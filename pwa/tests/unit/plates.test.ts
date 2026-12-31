import { expect, it } from 'vitest';
import { platesPerSide } from '@/domain/plates';

it('片側に付けるプレートを重い順に出す', () => {
  expect(platesPerSide(20)).toEqual([]);
  expect(platesPerSide(75)).toEqual([25, 2.5]);
  expect(platesPerSide(100)).toEqual([25, 15]);
  expect(platesPerSide(202.5)).toEqual([25, 25, 25, 15, 1.25]);
});
it('バーより軽い・ぴったり作れない重量は出さない', () => {
  expect(platesPerSide(15)).toBeNull();
  expect(platesPerSide(76)).toBeNull();
});
