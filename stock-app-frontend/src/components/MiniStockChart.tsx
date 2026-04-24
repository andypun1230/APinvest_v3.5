import React, { memo, useMemo } from 'react';
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  Pressable,
} from 'react-native';
import { LineChart } from 'react-native-chart-kit';

export type StockChartRange = '1D' | '1W' | '1M' | '1Y';

export type ChartPoint = {
  date: string;
  close: number;
};

type MiniStockChartProps = {
  points: ChartPoint[];
  selectedRange: StockChartRange;
  loading: boolean;
  onSelectRange: (range: StockChartRange) => void;
  theme: {
    card: string;
    border: string;
    text: string;
    subtext: string;
    background: string;
  };
  accentColorHex: string;
  isTraditionalChinese: boolean;
};

const RANGE_OPTIONS: StockChartRange[] = ['1D', '1W', '1M', '1Y'];

function formatShortLabel(dateString: string, range: StockChartRange) {
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) {
    return '';
  }

  if (range === '1D') {
    return date.toLocaleTimeString([], {
      hour: 'numeric',
      minute: '2-digit',
    });
  }

  if (range === '1Y') {
    return date.toLocaleDateString([], {
      month: 'short',
      year: '2-digit',
    });
  }

  return date.toLocaleDateString([], {
    month: 'short',
    day: 'numeric',
  });
}

function MiniStockChart({
  points,
  selectedRange,
  loading,
  onSelectRange,
  theme,
  accentColorHex,
  isTraditionalChinese,
}: MiniStockChartProps) {
  const { width } = useWindowDimensions();
  const chartWidth = Math.max(width - 92, 240);
  const accentSoft = `${accentColorHex}14`;
  const accentBorder = `${accentColorHex}33`;

  const chartData = useMemo(() => {
    if (!points.length) {
      return null;
    }

    const step = points.length <= 4 ? 1 : Math.ceil(points.length / 4);
    const labels = points.map((point, index) =>
      index % step === 0 || index === points.length - 1
        ? formatShortLabel(point.date, selectedRange)
        : ''
    );

    return {
      labels,
      datasets: [
        {
          data: points.map((point) => point.close),
          strokeWidth: 2,
        },
      ],
    };
  }, [points, selectedRange]);

  const hasChart = !!chartData && points.length >= 2;
  const chartMin = hasChart ? Math.min(...points.map((point) => point.close)) : null;
  const chartMax = hasChart ? Math.max(...points.map((point) => point.close)) : null;

  function formatPriceLabel(value: string) {
    const numericValue = Number(value);
    if (Number.isNaN(numericValue)) {
      return value;
    }

    if (chartMax !== null && chartMin !== null && Math.abs(chartMax - chartMin) < 1) {
      return `$${numericValue.toFixed(2)}`;
    }

    return `$${numericValue.toFixed(0)}`;
  }

  return (
    <View
      style={[
        styles.card,
        { backgroundColor: theme.card, borderColor: theme.border },
      ]}
    >
      <View style={styles.headerRow}>
        <Text style={[styles.title, { color: theme.text }]}>
          {isTraditionalChinese ? '價格走勢' : 'Price chart'}
        </Text>
        <View style={styles.rangeRow}>
          {RANGE_OPTIONS.map((range) => {
            const isActive = range === selectedRange;

            return (
              <Pressable
                key={range}
                style={[
                  styles.rangeButton,
                  {
                    backgroundColor: isActive ? accentSoft : theme.background,
                    borderColor: isActive ? accentBorder : theme.border,
                  },
                ]}
                onPress={() => onSelectRange(range)}
              >
                <Text
                  style={[
                    styles.rangeButtonText,
                    { color: isActive ? accentColorHex : theme.subtext },
                  ]}
                >
                  {range}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {loading ? (
        <View style={styles.stateBox}>
          <ActivityIndicator size="small" color={accentColorHex} />
          <Text style={[styles.stateText, { color: theme.subtext }]}>
            {isTraditionalChinese ? '正在載入圖表資料...' : 'Loading chart data...'}
          </Text>
        </View>
      ) : hasChart ? (
        <View style={styles.chartWrap}>
          <LineChart
            data={chartData}
            width={chartWidth}
            height={180}
            withDots={false}
            withInnerLines
            withOuterLines={false}
            withVerticalLines={false}
            withHorizontalLines
            withShadow={false}
            withVerticalLabels
            withHorizontalLabels
            bezier
            yAxisLabel=""
            yAxisSuffix=""
            segments={3}
            fromZero={false}
            formatYLabel={formatPriceLabel}
            chartConfig={{
              backgroundGradientFrom: theme.card,
              backgroundGradientTo: theme.card,
              decimalPlaces: 2,
              color: () => accentColorHex,
              labelColor: () => theme.subtext,
              propsForBackgroundLines: {
                stroke: theme.border,
                strokeDasharray: '4 4',
                strokeWidth: 1,
              },
              propsForLabels: {
                fontSize: 10,
              },
            }}
            style={styles.chart}
          />
        </View>
      ) : (
        <View style={styles.stateBox}>
          <Text style={[styles.stateText, { color: theme.subtext }]}>
            {isTraditionalChinese ? '暫時未能提供圖表資料。' : 'Chart data unavailable right now.'}
          </Text>
        </View>
      )}
    </View>
  );
}

export default memo(MiniStockChart, (prevProps, nextProps) => {
  return (
    prevProps.points === nextProps.points &&
    prevProps.selectedRange === nextProps.selectedRange &&
    prevProps.loading === nextProps.loading &&
    prevProps.onSelectRange === nextProps.onSelectRange &&
    prevProps.accentColorHex === nextProps.accentColorHex &&
    prevProps.isTraditionalChinese === nextProps.isTraditionalChinese &&
    prevProps.theme.card === nextProps.theme.card &&
    prevProps.theme.border === nextProps.theme.border &&
    prevProps.theme.text === nextProps.theme.text &&
    prevProps.theme.subtext === nextProps.theme.subtext &&
    prevProps.theme.background === nextProps.theme.background
  );
});

const styles = StyleSheet.create({
  card: {
    borderRadius: 22,
    padding: 18,
    marginBottom: 16,
    borderWidth: 1,
  },
  headerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 10,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
  },
  rangeRow: {
    flexDirection: 'row',
    gap: 8,
  },
  rangeButton: {
    borderRadius: 999,
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  rangeButtonText: {
    fontSize: 12,
    fontWeight: '800',
  },
  chartWrap: {
    marginTop: 14,
    overflow: 'hidden',
    borderRadius: 16,
    alignItems: 'center',
  },
  chart: {
    marginLeft: -28,
  },
  stateBox: {
    minHeight: 160,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 18,
  },
  stateText: {
    marginTop: 10,
    fontSize: 14,
    lineHeight: 20,
    textAlign: 'center',
  },
});
