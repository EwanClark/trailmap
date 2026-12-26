import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { ReactNode, useState } from 'react';
import { LayoutAnimation, StyleSheet, Text, View } from 'react-native';

import { useApp } from '../lib/store';
import { RAIN } from '../lib/theme';
import { compass, Day, describeDrops, useWeather, Wind } from '../lib/weather';
import { Tappable } from './Tappable';

type Props = ReturnType<typeof useWeather>;

// The short answer, for the small card. It's always two lines, so the card doesn't change size when the weather arrives
export function WeatherSummary({ weather, failed }: Props) {
  const waiting = failed ? 'Weather unavailable' : 'Checking the weather...';
  return (
    <View style={styles.summary}>
      <SummaryLine icon="weather-windy" title={weather?.windiness} text={weather ? ` · ${describeWind(weather)}` : waiting} />
      <SummaryLine icon="water-outline" title={weather?.ground} text={weather ? ` · ${weather.reason}` : ''} />
    </View>
  );
}

function describeWind({ wind, windFrom, gusts }: Wind) {
  return `${Math.round(wind)} mph ${compass(windFrom)}, gusts ${Math.round(gusts)} mph`;
}

function SummaryLine({ icon, title, text }: { icon: 'water-outline' | 'weather-windy'; title?: string; text: string }) {
  const { colours } = useApp();
  return (
    <View style={styles.line}>
      <MaterialCommunityIcons name={icon} size={18} color={colours.muted} />
      <Text numberOfLines={1} style={[styles.lineText, { color: colours.muted }]}>
        <Text style={{ color: colours.text, fontWeight: '600' }}>{title}</Text>
        {text}
      </Text>
    </View>
  );
}

// When it last rained and what the next few days will be like, for the open card
export function WeatherDays({ weather, failed, retry }: Props) {
  const { colours } = useApp();
  const [showPrevious, setShowPrevious] = useState(false);

  return (
    <View style={styles.weather}>
      <Text style={[styles.title, { color: colours.text }]}>Weather</Text>
      {!weather && !failed && <Text style={{ color: colours.muted }}>Checking the weather...</Text>}
      {!weather && failed && (
        <View style={styles.failed}>
          <Text style={{ color: colours.muted }}>Couldn't get the weather</Text>
          <Tappable hitSlop={12} onPress={retry}>
            <Text style={{ color: colours.accent, fontWeight: '600' }}>Try again</Text>
          </Tappable>
        </View>
      )}
      {weather && (
        <View style={[styles.box, { borderColor: colours.line }]}>
          <Row name="Last rain" title={weather.lastRain}>
            {weather.lastRainDrops > 0 && <Rain text={describeDrops(weather.lastRainDrops)} drops={weather.lastRainDrops} />}
          </Row>
          <Tappable
            style={[styles.row, styles.previous, { borderColor: colours.line }]}
            onPress={() => {
              LayoutAnimation.configureNext(LayoutAnimation.create(200, 'easeInEaseOut', 'opacity'));
              setShowPrevious(!showPrevious);
            }}>
            <Text style={{ color: colours.accent, fontSize: 15, fontWeight: '600' }}>Previous days</Text>
            <MaterialCommunityIcons name={showPrevious ? 'chevron-up' : 'chevron-down'} size={22} color={colours.accent} />
          </Tappable>
          {showPrevious && weather.previousDays.map((day) => <DayRow key={day.name} day={day} />)}
          {weather.days.map((day) => (
            <DayRow key={day.name} day={day} />
          ))}
        </View>
      )}
      {weather && (
        <Text style={{ color: colours.muted, fontSize: 12 }}>
          Prediction using Open-Meteo. It might not be accurate.
        </Text>
      )}
    </View>
  );
}

function DayRow({ day }: { day: Day }) {
  const { colours } = useApp();
  return (
    <Row
      name={day.name}
      temperature={`${Math.round(day.high)}° / ${Math.round(day.low)}°`}
      title={`${day.ground} ground, ${day.windiness.toLowerCase()}`}>
      {day.rain.map((shower) => (
        <Rain key={shower.text} {...shower} />
      ))}
      <Text style={{ color: colours.muted, fontSize: 14 }}>{describeWind(day)}</Text>
    </Row>
  );
}

// More drops for heavier rain
function Rain({ text, drops }: { text: string; drops: number }) {
  const { colours } = useApp();
  return (
    <View style={styles.rain}>
      <Text style={[styles.rainText, { color: colours.muted }]}>{text}</Text>
      {Array.from({ length: drops }, (_, i) => (
        <MaterialCommunityIcons key={i} name="water" size={16} color={RAIN} style={styles.drop} />
      ))}
    </View>
  );
}

function Row({ name, title, temperature, children }: { name: string; title: string; temperature?: string; children: ReactNode }) {
  const { colours } = useApp();
  return (
    <View style={[styles.row, { borderColor: colours.line }]}>
      <View style={styles.name}>
        <Text style={{ color: colours.text, fontSize: 15 }}>{name}</Text>
        {temperature && <Text style={{ color: colours.muted, fontSize: 14 }}>{temperature}</Text>}
      </View>
      <View style={styles.conditions}>
        <Text style={[styles.main, { color: colours.text }]}>{title}</Text>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  summary: { gap: 6, paddingHorizontal: 18, paddingBottom: 18 },
  line: { height: 20, flexDirection: 'row', alignItems: 'center', gap: 8 },
  lineText: { flex: 1, fontSize: 15 },
  weather: { gap: 10 },
  title: { fontSize: 16, fontWeight: '600' },
  failed: { flexDirection: 'row', justifyContent: 'space-between' },
  // The lines between rows are on top of each row, so this hides the first one
  box: { paddingHorizontal: 14, borderRadius: 16, borderWidth: 1, overflow: 'hidden' },
  row: { flexDirection: 'row', gap: 10, paddingVertical: 12, marginTop: -1, borderTopWidth: 1 },
  previous: { justifyContent: 'space-between' },
  name: { width: 80, gap: 2 },
  conditions: { flex: 1, gap: 2 },
  rain: { flexDirection: 'row', alignItems: 'center' },
  rainText: { flex: 1, marginRight: 12, fontSize: 14 },
  // The icon has space at its sides, so this closes the gap
  drop: { marginLeft: -5 },
  main: { fontSize: 15, fontWeight: '600' },
});
