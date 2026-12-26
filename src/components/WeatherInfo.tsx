import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { ReactNode, useState } from 'react';
import { LayoutAnimation, StyleSheet, Text, View } from 'react-native';

import { useApp } from '../lib/store';
import { RAIN } from '../lib/theme';
import { Day, describeDrops, useWeather, Wind, windArrow } from '../lib/weather';
import { SummaryItem, SummaryLine } from './SummaryLine';
import { Tappable } from './Tappable';

type Props = ReturnType<typeof useWeather>;

// The short answer, for the small card
export function WeatherSummary({ weather, failed }: Props) {
  return (
    <SummaryLine>
      <SummaryItem icon="weather-windy" text={weather?.windiness ?? (failed ? 'Weather unavailable' : 'Checking the weather...')} />
      {weather && <SummaryItem icon="water-outline" text={weather.ground} />}
    </SummaryLine>
  );
}

function WindText({ wind, windFrom, gusts }: Wind) {
  return (
    <>
      {Math.round(wind)} mph <MaterialCommunityIcons name={windArrow(windFrom)} size={15} />, gusts {Math.round(gusts)} mph
    </>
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
          <Row name="Now" title={`${weather.ground} ground, ${weather.windiness.toLowerCase()}`}>
            <Text style={{ color: colours.muted, fontSize: 14 }}>{weather.reason}</Text>
            <Text style={{ color: colours.muted, fontSize: 14 }}>
              <WindText {...weather} />
            </Text>
          </Row>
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
          Weather from Open-Meteo. Ground conditions are an estimate.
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
      date={day.date}
      temperature={`${Math.round(day.high)}° / ${Math.round(day.low)}°`}
      title={`${day.ground} ground, ${day.windiness.toLowerCase()}`}>
      {day.rain.map((shower) => (
        <Rain key={shower.text} {...shower} />
      ))}
      <Text style={{ color: colours.muted, fontSize: 14 }}>
        <WindText {...day} />
      </Text>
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

type RowProps = { name: string; date?: string; temperature?: string; title: string; children: ReactNode };

function Row({ name, date, temperature, title, children }: RowProps) {
  const { colours } = useApp();
  return (
    <View style={[styles.row, { borderColor: colours.line }]}>
      <View style={styles.name}>
        <Text style={{ color: colours.text, fontSize: 15 }}>{name}</Text>
        {date && <Text style={{ color: colours.muted, fontSize: 14 }}>{date}</Text>}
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
