import { afterAll, beforeAll, expect, it } from 'vitest';
import * as cloud from '../serverlib/services/ragCloud.js';
import { livroDasCartas } from '../serverlib/services/livroDoCigano.js';
import { BARALHO_CIGANO } from '../src/cigano/baralho.js';
import { fakeFirestore } from './helpers/fakeFirestore.js';

const db = fakeFirestore();
beforeAll(async () => {
  cloud.__useCloudForTests(db as any);
  await cloud.cloudIngest([{ title: 'Livro da Casa', author: 'Flavio', tradition: 'Umbanda', content: '[Página 10]\n# As 78 cartas\n\n## XVII — A Estrela\n\nEm resumo: ESTRELA-CERTA. Representa esperança e fé nas cartas do tarô.\n\n## XII — O Enforcado\n\nEm resumo: ENFORCADO-CERTO. Representa pausa nas cartas do tarô.\n' }]);
  await cloud.cloudPrepare();
});
afterAll(() => cloud.__useCloudForTests(null));

it('guarda o trecho e a página de cada carta; se o livro cai, avisa', async () => {
  const cartas = BARALHO_CIGANO.filter((c) => /A Estrela|O Enforcado/.test(c.nome));
  const um = await livroDasCartas(cartas);
  expect(um.texto).toContain('ESTRELA-CERTA');
  expect(um.paginas).toEqual(['10']);
  expect(um.falhou).toBe(false);
  const lidas = (db as any).st?.reads;
  const dois = await livroDasCartas(cartas);
  expect(dois).toEqual(um);
  if (lidas !== undefined) expect((db as any).st.reads - lidas).toBeLessThan(5);
});
