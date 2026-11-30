import * as libSamplerateNs from '@alexanderolsen/libsamplerate-js';

type LibSamplerateShape = {
  ConverterType: { SRC_SINC_MEDIUM_QUALITY: number };
  create: (
    channels: number,
    inRate: number,
    outRate: number,
    options: { converterType: number },
  ) => Promise<{
    simple: (data: Float32Array) => Float32Array;
    destroy: () => void;
  }>;
};

function resolveLibSamplerate(): LibSamplerateShape {
  const withDefault = libSamplerateNs as LibSamplerateShape & { default?: LibSamplerateShape };
  const mod = withDefault.default ?? (withDefault as LibSamplerateShape);
  if (!mod?.ConverterType || typeof mod.create !== 'function') {
    throw new Error('@alexanderolsen/libsamplerate-js: missing ConverterType/create');
  }
  return mod;
}

const libSamplerate = resolveLibSamplerate();

export const ConverterType = libSamplerate.ConverterType;
export const create = libSamplerate.create;