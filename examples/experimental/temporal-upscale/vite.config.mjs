// Local prototype config: builds the example against LOCAL SOURCE of deck.gl, through Vite aliases.
//
//   DECK_GL_SOURCE   path of a deck.gl checkout that has the `_temporal` prop
//
// The luma.gl, loaders.gl, math.gl and probe.gl packages come from the node_modules of the
// deck.gl checkout (see `deckDependencies`). The upscaler is `TemporalUpscaler` from
// `@luma.gl/engine/effects` (luma.gl 10.0.0).

import {defineConfig} from 'vite';
import {resolve} from 'path';
import baseConfig from '../../vite.config.local.mjs';

const deckSource = process.env.DECK_GL_SOURCE;
if (!deckSource) {
  throw new Error('Set DECK_GL_SOURCE');
}

// The deck.gl source needs the vis.gl releases that its own checkout installs. Resolve these
// packages from the deck.gl checkout for every importer, so that only one copy loads.
const VIS_GL_PACKAGE = /^@(luma|loaders|math|probe)\.gl\//;
const deckImporter = resolve(deckSource, 'modules/core/src/index.ts');
const deckDependencies = {
  name: 'deck-source-dependencies',
  enforce: 'pre',
  resolveId(source, importer, options) {
    return VIS_GL_PACKAGE.test(source)
      ? this.resolve(source, deckImporter, {...options, skipSelf: true})
      : null;
  }
};

export default defineConfig(async env => {
  const base = await baseConfig(env);
  return {
    ...base,
    plugins: [deckDependencies, ...(base.plugins ?? [])],
    resolve: {
      ...base.resolve,
      dedupe: [],
      // The deck.gl source imports the `@deck.gl/core/arrow` and `@deck.gl/core/sql` subpaths.
      // Match them before the `@deck.gl/core` alias, which points at one file.
      alias: [
        {
          find: /^@deck\.gl\/core\/arrow$/,
          replacement: resolve(deckSource, 'modules/core/src/arrow/upstream-luma/arrow-converter.ts')
        },
        {
          find: /^@deck\.gl\/core\/sql$/,
          replacement: resolve(deckSource, 'modules/core/src/arrow/upstream-math/sql-parser.ts')
        },
        ...Object.entries(base.resolve.alias).map(([find, replacement]) => ({find, replacement}))
      ]
    },
    server: {
      ...base.server,
      open: false
    }
  };
});
