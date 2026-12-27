import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { ComponentRef, ReactNode, RefObject, useEffect, useRef, useState } from 'react';
import { Animated, PanResponder, ScrollView, StyleSheet, View } from 'react-native';

import { useApp } from '../lib/store';

// The page the list is on, so it can scroll when you drag to the top or bottom
export type Page = { view: ComponentRef<typeof ScrollView> | null; scrolled: number; height: number; contentHeight: number };

type Props<T> = {
  items: T[];
  page: RefObject<Page>;
  renderItem: (item: T) => ReactNode;
  onReorder: (items: T[]) => void;
};

// How close to the top or bottom of the page starts it scrolling
const EDGE = 110;

// A list you put in order by dragging the handles
export function DragList<T extends { id: string }>({ items, page, renderItem, onReorder }: Props<T>) {
  const { colours } = useApp();
  const [draggingId, setDraggingId] = useState<string | null>(null);
  // How far each row has moved from its place. Dropping one starts these again, in the same update as the new order
  const [moves, setMoves] = useState(() => new Map<string, Animated.Value>());
  // Goes up with each drop, which makes the rows again. React can miss the end of a quick drag, so it wouldn't know
  // to move the old ones back, and they'd be stuck on top of each other
  const [drops, setDrops] = useState(0);
  const rows = useRef(new Map<string, { y: number; height: number }>());
  const drag = useRef({ from: 0, to: 0, fingerMoved: 0, fingerAt: 0, scrolledAtStart: 0 });
  const scrolling = useRef<ReturnType<typeof setInterval>>(undefined);
  useEffect(() => () => clearInterval(scrolling.current), []);

  function moveOf(id: string) {
    if (!moves.has(id)) moves.set(id, new Animated.Value(0));
    return moves.get(id)!;
  }

  const slide = (id: string, toValue: number) => Animated.timing(moveOf(id), { toValue, duration: 150, useNativeDriver: false });

  function start(index: number) {
    drag.current = { from: index, to: index, fingerMoved: 0, fingerAt: 0, scrolledAtStart: page.current.scrolled };
    setDraggingId(items[index].id);
    scrolling.current = setInterval(scrollAtEdge, 16);
  }

  function move(fingerMoved: number, fingerAt: number) {
    drag.current.fingerMoved = fingerMoved;
    drag.current.fingerAt = fingerAt;
    update();
  }

  function scrollAtEdge() {
    const { view, scrolled, height, contentHeight } = page.current;
    const { fingerAt } = drag.current;
    if (!fingerAt) return;
    // Faster the closer you are to the edge
    const past = fingerAt < EDGE ? fingerAt - EDGE : Math.max(0, fingerAt - (height - EDGE));
    const scrollTo = Math.min(Math.max(0, contentHeight - height), Math.max(0, scrolled + past / 8));
    if (scrollTo === scrolled) return;
    page.current.scrolled = scrollTo;
    view?.scrollTo({ y: scrollTo, animated: false });
    update();
  }

  // Moves the row with your finger, and the others out of its way
  function update() {
    const { from, to, fingerMoved, scrolledAtStart } = drag.current;
    const { id } = items[from];
    const row = rows.current.get(id)!;
    const moved = fingerMoved + page.current.scrolled - scrolledAtStart;
    moveOf(id).setValue(moved);

    const middle = row.y + row.height / 2 + moved;
    const newTo = items.filter((item) => {
      const other = rows.current.get(item.id)!;
      return item.id !== id && other.y + other.height / 2 < middle;
    }).length;
    if (newTo === to) return;
    drag.current.to = newTo;
    items.forEach((item, index) => {
      if (index === from) return;
      const down = index < from && index >= newTo;
      const up = index > from && index <= newTo;
      slide(item.id, down ? row.height : up ? -row.height : 0).start();
    });
  }

  function drop() {
    clearInterval(scrolling.current);
    const { from, to } = drag.current;
    // The heights of the rows it's going past
    const passed = items.filter((_, i) => i !== from && i >= Math.min(from, to) && i <= Math.max(from, to));
    const distance = passed.reduce((sum, item) => sum + rows.current.get(item.id)!.height, 0);
    slide(items[from].id, to > from ? distance : to < from ? -distance : 0).start(() => {
      const newItems = items.filter((_, index) => index !== from);
      newItems.splice(to, 0, items[from]);
      setMoves(new Map());
      setDrops((count) => count + 1);
      setDraggingId(null);
      if (to !== from) onReorder(newItems);
    });
  }

  return (
    <View>
      {items.map((item, index) => (
        <Animated.View
          key={`${item.id} ${drops}`}
          onLayout={({ nativeEvent }) => rows.current.set(item.id, nativeEvent.layout)}
          style={[
            styles.row,
            { borderBottomColor: colours.line, transform: [{ translateY: moveOf(item.id) }] },
            item.id === draggingId && [styles.dragging, { backgroundColor: colours.surface }],
          ]}>
          {renderItem(item)}
          <Handle disabled={draggingId !== null} onStart={() => start(index)} onMove={move} onDrop={drop} />
        </Animated.View>
      ))}
    </View>
  );
}

type HandleProps = { disabled: boolean; onStart: () => void; onMove: (moved: number, at: number) => void; onDrop: () => void };

function Handle(props: HandleProps) {
  const { colours } = useApp();
  // The dragging is set up once, so it reads the latest values from here
  const latest = useRef(props);
  latest.current = props;
  const [responder] = useState(() =>
    PanResponder.create({
      onStartShouldSetPanResponder: () => !latest.current.disabled,
      // Otherwise the page would scroll instead
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => latest.current.onStart(),
      onPanResponderMove: (_, { dy, moveY }) => latest.current.onMove(dy, moveY),
      onPanResponderRelease: () => latest.current.onDrop(),
      onPanResponderTerminate: () => latest.current.onDrop(),
    }),
  );

  return (
    <View {...responder.panHandlers} hitSlop={14} accessibilityLabel="Drag to reorder">
      <MaterialCommunityIcons name="drag-horizontal-variant" size={24} color={colours.muted} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14, borderBottomWidth: 1 },
  dragging: { zIndex: 1, elevation: 4, borderRadius: 12 },
});
