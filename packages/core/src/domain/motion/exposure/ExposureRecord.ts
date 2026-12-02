import type { ReadonlyFloat64Array } from '../../../shared/binary/ReadonlyTypedArray';
import { ensureIndexInRange, ensureInvariant } from '../../../shared/errors/GyroViewError';
import { countBelow } from '../../../shared/math/countAtOrBelow';
import {
  type Microseconds,
  microseconds,
  milliseconds,
  millisecondsToMicroseconds,
  seconds,
  type Seconds,
} from '../../../shared/units/time';

/**
 * How near a time an entry must be stamped to be stamped at it: the coarsest stamps a record
 * holds are whole milliseconds, those of a camera with the float gyro layout.
 */
const STAMP_RESOLUTION = millisecondsToMicroseconds(milliseconds(1));

export interface ExposureEntry {
  readonly captureTime: Microseconds;
  readonly shutterTime: Seconds;
}

/**
 * Capture times and shutter durations of every frame the sensor produced, in order.
 */
export class ExposureRecord {
  public constructor(
    private readonly captureTimeStore: Float64Array,
    private readonly shutterTimeStore: Float64Array,
  ) {
    ensureInvariant(
      captureTimeStore.length === shutterTimeStore.length,
      'exposure record arrays disagree on the entry count',
    );
  }

  public get length(): number {
    return this.captureTimeStore.length;
  }

  public get captureTimes(): ReadonlyFloat64Array {
    return this.captureTimeStore;
  }

  public get shutterTimes(): ReadonlyFloat64Array {
    return this.shutterTimeStore;
  }

  public entryAt(index: number): ExposureEntry {
    ensureIndexInRange(index, this.length, 'exposure entry');
    return {
      captureTime: microseconds(this.captureTimeStore[index] ?? 0),
      shutterTime: seconds(this.shutterTimeStore[index] ?? 0),
    };
  }

  /**
   * Index of the first entry captured at or after `captureTime`, or the length when none is.
   */
  public indexAtOrAfter(captureTime: Microseconds): number {
    const store = this.captureTimeStore;
    return countBelow(store.length, (index) => store[index] ?? Infinity, captureTime);
  }

  /**
   * Index of the entry stamped at `captureTime`, to the stamps' resolution; undefined when the
   * time falls between entries.
   */
  public indexStampedAt(captureTime: Microseconds): number | undefined {
    const index = this.indexAtOrAfter(microseconds(captureTime - STAMP_RESOLUTION));
    const stamp = this.captureTimeStore[index];
    return stamp !== undefined && Math.abs(stamp - captureTime) < STAMP_RESOLUTION
      ? index
      : undefined;
  }

  /**
   * The `count` entries starting at `start`, as their own record.
   */
  public slice(start: number, count: number): ExposureRecord {
    ensureInvariant(
      start >= 0 && count >= 0 && start + count <= this.length,
      'exposure slice out of range',
    );
    return new ExposureRecord(
      this.captureTimeStore.slice(start, start + count),
      this.shutterTimeStore.slice(start, start + count),
    );
  }
}
