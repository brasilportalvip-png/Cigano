import { parseAndValidateDate } from '../utils/dateNormalizer.js';

export interface GuardianAngel {
  number: number;
  name: string;
  choir: string;
  archangel: string;
  period: string;
  virtue: string;
}

export interface CabalaResult {
  methodVersion: string;
  sephirahNumber: number;
  sephirahName: string;
  divineAttribute: string;
  rulingArchangel: string;
  guardianAngel: GuardianAngel;
  angelicChoir: string;
  spiritualGuidance: string;
}

const SEPHIROTH = [
  { number: 1, name: 'Kether (Coroa)', attribute: 'Vontade Divina e Propósito Primordial', archangel: 'Metatron', choir: 'Serafins' },
  { number: 2, name: 'Chokmah (Sabedoria)', attribute: 'Intuição Pura e Sabedoria Criativa', archangel: 'Raziel', choir: 'Querubins' },
  { number: 3, name: 'Binah (Entendimento)', attribute: 'Discernimento, Estrutura e Compreensão Profunda', archangel: 'Tzaphkiel', choir: 'Tronos' },
  { number: 4, name: 'Chesed (Misericórdia)', attribute: 'Generosidade, Expansão e Amor Incondicional', archangel: 'Tzadkiel', choir: 'Dominações' },
  { number: 5, name: 'Geburah (Fortaleza)', attribute: 'Coragem, Firmeza, Disciplina e Proteção', archangel: 'Kamael', choir: 'Potências' },
  { number: 6, name: 'Tiphareth (Beleza)', attribute: 'Harmonia, Equilíbrio do Coração e Conexão Superior', archangel: 'Raphael', choir: 'Virtudes' },
  { number: 7, name: 'Netzach (Vitória)', attribute: 'Perseverança, Paixão e Superação das Provações', archangel: 'Haniel', choir: 'Principados' },
  { number: 8, name: 'Hod (Glória)', attribute: 'Comunicação Clara, Verdade e Intelecto Espiritual', archangel: 'Michael', choir: 'Arcanjos' },
  { number: 9, name: 'Yesod (Fundamento)', attribute: 'Sensibilidade Astral, Imaginação e Alicerce', archangel: 'Gabriel', choir: 'Anjos' },
  { number: 10, name: 'Malkuth (Reino)', attribute: 'Materialização, Realização Terrena e Força no Mundo', archangel: 'Sandalphon', choir: 'Ishim' },
];

/**
 * Os 72 anjos da Shem HaMephorash pelo dia de nascimento (tabela tradicional usada no Brasil:
 * cada anjo rege 5 dias a partir de 21 de março; 9 coros de 8 anjos).
 * Antes havia só 19 anjos e um cálculo aproximado ((mês-1)*30+dia) que errava o anjo da maioria das pessoas.
 */
type AnjoComPeriodo = GuardianAngel & { start: [number, number]; end: [number, number] };
export const ANJOS_72: AnjoComPeriodo[] = [
  { number: 1, name: 'Vehuiah', choir: 'Serafins', archangel: 'Metatron', period: '21 a 25 de Março', virtue: 'Vontade transformadora e clareza espiritual', start: [3, 21], end: [3, 25] },
  { number: 2, name: 'Jeliel', choir: 'Serafins', archangel: 'Metatron', period: '26 a 30 de Março', virtue: 'Harmonia, fidelidade e paz interior', start: [3, 26], end: [3, 30] },
  { number: 3, name: 'Sitael', choir: 'Serafins', archangel: 'Metatron', period: '31 de Março a 04 de Abril', virtue: 'Nobreza, retidão e vitória sobre adversidades', start: [3, 31], end: [4, 4] },
  { number: 4, name: 'Elemiah', choir: 'Serafins', archangel: 'Metatron', period: '05 a 09 de Abril', virtue: 'Proteção nas viagens e alívio do espírito', start: [4, 5], end: [4, 9] },
  { number: 5, name: 'Mahasiah', choir: 'Serafins', archangel: 'Metatron', period: '10 a 14 de Abril', virtue: 'Paz, serenidade e ciência das leis universais', start: [4, 10], end: [4, 14] },
  { number: 6, name: 'Lelahel', choir: 'Serafins', archangel: 'Metatron', period: '15 a 20 de Abril', virtue: 'Luz curativa, arte e nobreza da alma', start: [4, 15], end: [4, 20] },
  { number: 7, name: 'Achaiah', choir: 'Serafins', archangel: 'Metatron', period: '21 a 25 de Abril', virtue: 'Paciência, segredos da natureza e perseverança', start: [4, 21], end: [4, 25] },
  { number: 8, name: 'Cahetel', choir: 'Serafins', archangel: 'Metatron', period: '26 a 30 de Abril', virtue: 'Bênçãos divinas, colheita fértil e gratidão', start: [4, 26], end: [4, 30] },
  { number: 9, name: 'Haziel', choir: 'Querubins', archangel: 'Raziel', period: '01 a 05 de Maio', virtue: 'Misericórdia divina e reconciliação', start: [5, 1], end: [5, 5] },
  { number: 10, name: 'Aladiah', choir: 'Querubins', archangel: 'Raziel', period: '06 a 10 de Maio', virtue: 'Cura das feridas da alma e regeneração moral', start: [5, 6], end: [5, 10] },
  { number: 11, name: 'Lauviah', choir: 'Querubins', archangel: 'Raziel', period: '11 a 15 de Maio', virtue: 'Vitória sobre o orgulho e sabedoria serena', start: [5, 11], end: [5, 15] },
  { number: 12, name: 'Hahaiah', choir: 'Querubins', archangel: 'Raziel', period: '16 a 20 de Maio', virtue: 'Refúgio espiritual, sonhos proféticos e amparo', start: [5, 16], end: [5, 20] },
  { number: 13, name: 'Iezalel', choir: 'Querubins', archangel: 'Raziel', period: '21 a 25 de Maio', virtue: 'Proteção do coro dos Querubins e força do arcanjo Raziel', start: [5, 21], end: [5, 25] },
  { number: 14, name: 'Mebahel', choir: 'Querubins', archangel: 'Raziel', period: '26 a 31 de Maio', virtue: 'Proteção do coro dos Querubins e força do arcanjo Raziel', start: [5, 26], end: [5, 31] },
  { number: 15, name: 'Hariel', choir: 'Querubins', archangel: 'Raziel', period: '01 a 05 de Junho', virtue: 'Proteção do coro dos Querubins e força do arcanjo Raziel', start: [6, 1], end: [6, 5] },
  { number: 16, name: 'Hekamiah', choir: 'Querubins', archangel: 'Raziel', period: '06 a 10 de Junho', virtue: 'Proteção do coro dos Querubins e força do arcanjo Raziel', start: [6, 6], end: [6, 10] },
  { number: 17, name: 'Lauviah II', choir: 'Tronos', archangel: 'Tzaphkiel', period: '11 a 15 de Junho', virtue: 'Proteção do coro dos Tronos e força do arcanjo Tzaphkiel', start: [6, 11], end: [6, 15] },
  { number: 18, name: 'Caliel', choir: 'Tronos', archangel: 'Tzaphkiel', period: '16 a 21 de Junho', virtue: 'Proteção do coro dos Tronos e força do arcanjo Tzaphkiel', start: [6, 16], end: [6, 21] },
  { number: 19, name: 'Leuviah', choir: 'Tronos', archangel: 'Tzaphkiel', period: '22 a 26 de Junho', virtue: 'Proteção do coro dos Tronos e força do arcanjo Tzaphkiel', start: [6, 22], end: [6, 26] },
  { number: 20, name: 'Pahaliah', choir: 'Tronos', archangel: 'Tzaphkiel', period: '27 de Junho a 01 de Julho', virtue: 'Proteção do coro dos Tronos e força do arcanjo Tzaphkiel', start: [6, 27], end: [7, 1] },
  { number: 21, name: 'Nelchael', choir: 'Tronos', archangel: 'Tzaphkiel', period: '02 a 06 de Julho', virtue: 'Conhecimento da verdade e proteção contra ilusões', start: [7, 2], end: [7, 6] },
  { number: 22, name: 'Ieiaiel', choir: 'Tronos', archangel: 'Tzaphkiel', period: '07 a 11 de Julho', virtue: 'Proteção do coro dos Tronos e força do arcanjo Tzaphkiel', start: [7, 7], end: [7, 11] },
  { number: 23, name: 'Melahel', choir: 'Tronos', archangel: 'Tzaphkiel', period: '12 a 16 de Julho', virtue: 'Proteção do coro dos Tronos e força do arcanjo Tzaphkiel', start: [7, 12], end: [7, 16] },
  { number: 24, name: 'Haheuiah', choir: 'Tronos', archangel: 'Tzaphkiel', period: '17 a 22 de Julho', virtue: 'Proteção do coro dos Tronos e força do arcanjo Tzaphkiel', start: [7, 17], end: [7, 22] },
  { number: 25, name: 'Nith-Haiah', choir: 'Dominações', archangel: 'Tzadkiel', period: '23 a 27 de Julho', virtue: 'Proteção do coro dos Dominações e força do arcanjo Tzadkiel', start: [7, 23], end: [7, 27] },
  { number: 26, name: 'Haaiah', choir: 'Dominações', archangel: 'Tzadkiel', period: '28 de Julho a 01 de Agosto', virtue: 'Proteção do coro dos Dominações e força do arcanjo Tzadkiel', start: [7, 28], end: [8, 1] },
  { number: 27, name: 'Ierathel', choir: 'Dominações', archangel: 'Tzadkiel', period: '02 a 06 de Agosto', virtue: 'Propagação da luz e libertação de inimigos', start: [8, 2], end: [8, 6] },
  { number: 28, name: 'Seheiah', choir: 'Dominações', archangel: 'Tzadkiel', period: '07 a 12 de Agosto', virtue: 'Proteção do coro dos Dominações e força do arcanjo Tzadkiel', start: [8, 7], end: [8, 12] },
  { number: 29, name: 'Reiyel', choir: 'Dominações', archangel: 'Tzadkiel', period: '13 a 17 de Agosto', virtue: 'Proteção do coro dos Dominações e força do arcanjo Tzadkiel', start: [8, 13], end: [8, 17] },
  { number: 30, name: 'Omael', choir: 'Dominações', archangel: 'Tzadkiel', period: '18 a 22 de Agosto', virtue: 'Proteção do coro dos Dominações e força do arcanjo Tzadkiel', start: [8, 18], end: [8, 22] },
  { number: 31, name: 'Lecabel', choir: 'Dominações', archangel: 'Tzadkiel', period: '23 a 28 de Agosto', virtue: 'Proteção do coro dos Dominações e força do arcanjo Tzadkiel', start: [8, 23], end: [8, 28] },
  { number: 32, name: 'Vasariah', choir: 'Dominações', archangel: 'Tzadkiel', period: '29 de Agosto a 02 de Setembro', virtue: 'Proteção do coro dos Dominações e força do arcanjo Tzadkiel', start: [8, 29], end: [9, 2] },
  { number: 33, name: 'Iehuiah', choir: 'Potências', archangel: 'Kamael', period: '03 a 07 de Setembro', virtue: 'Proteção do coro dos Potências e força do arcanjo Kamael', start: [9, 3], end: [9, 7] },
  { number: 34, name: 'Lehahiah', choir: 'Potências', archangel: 'Kamael', period: '08 a 12 de Setembro', virtue: 'Proteção do coro dos Potências e força do arcanjo Kamael', start: [9, 8], end: [9, 12] },
  { number: 35, name: 'Chavakiah', choir: 'Potências', archangel: 'Kamael', period: '13 a 17 de Setembro', virtue: 'Proteção do coro dos Potências e força do arcanjo Kamael', start: [9, 13], end: [9, 17] },
  { number: 36, name: 'Menadel', choir: 'Potências', archangel: 'Kamael', period: '18 a 23 de Setembro', virtue: 'Proteção do coro dos Potências e força do arcanjo Kamael', start: [9, 18], end: [9, 23] },
  { number: 37, name: 'Aniel', choir: 'Potências', archangel: 'Kamael', period: '24 a 28 de Setembro', virtue: 'Coragem para vencer o círculo vicioso e vitória moral', start: [9, 24], end: [9, 28] },
  { number: 38, name: 'Haamiah', choir: 'Potências', archangel: 'Kamael', period: '29 de Setembro a 03 de Outubro', virtue: 'Proteção do coro dos Potências e força do arcanjo Kamael', start: [9, 29], end: [10, 3] },
  { number: 39, name: 'Rehael', choir: 'Potências', archangel: 'Kamael', period: '04 a 08 de Outubro', virtue: 'Proteção do coro dos Potências e força do arcanjo Kamael', start: [10, 4], end: [10, 8] },
  { number: 40, name: 'Ieiazel', choir: 'Potências', archangel: 'Kamael', period: '09 a 13 de Outubro', virtue: 'Proteção do coro dos Potências e força do arcanjo Kamael', start: [10, 9], end: [10, 13] },
  { number: 41, name: 'Hahahel', choir: 'Virtudes', archangel: 'Raphael', period: '14 a 18 de Outubro', virtue: 'Proteção do coro dos Virtudes e força do arcanjo Raphael', start: [10, 14], end: [10, 18] },
  { number: 42, name: 'Mikael', choir: 'Virtudes', archangel: 'Raphael', period: '19 a 23 de Outubro', virtue: 'Ordem, segurança e fidelidade aos compromissos', start: [10, 19], end: [10, 23] },
  { number: 43, name: 'Veuliah', choir: 'Virtudes', archangel: 'Raphael', period: '24 a 28 de Outubro', virtue: 'Proteção do coro dos Virtudes e força do arcanjo Raphael', start: [10, 24], end: [10, 28] },
  { number: 44, name: 'Ielahiah', choir: 'Virtudes', archangel: 'Raphael', period: '29 de Outubro a 02 de Novembro', virtue: 'Proteção do coro dos Virtudes e força do arcanjo Raphael', start: [10, 29], end: [11, 2] },
  { number: 45, name: 'Sealiah', choir: 'Virtudes', archangel: 'Raphael', period: '03 a 07 de Novembro', virtue: 'Proteção do coro dos Virtudes e força do arcanjo Raphael', start: [11, 3], end: [11, 7] },
  { number: 46, name: 'Ariel', choir: 'Virtudes', archangel: 'Raphael', period: '08 a 12 de Novembro', virtue: 'Proteção do coro dos Virtudes e força do arcanjo Raphael', start: [11, 8], end: [11, 12] },
  { number: 47, name: 'Asaliah', choir: 'Virtudes', archangel: 'Raphael', period: '13 a 17 de Novembro', virtue: 'Proteção do coro dos Virtudes e força do arcanjo Raphael', start: [11, 13], end: [11, 17] },
  { number: 48, name: 'Mihael', choir: 'Virtudes', archangel: 'Raphael', period: '18 a 22 de Novembro', virtue: 'Proteção do coro dos Virtudes e força do arcanjo Raphael', start: [11, 18], end: [11, 22] },
  { number: 49, name: 'Vehuel', choir: 'Principados', archangel: 'Haniel', period: '23 a 27 de Novembro', virtue: 'Elevação da alma e amor generoso', start: [11, 23], end: [11, 27] },
  { number: 50, name: 'Daniel', choir: 'Principados', archangel: 'Haniel', period: '28 de Novembro a 02 de Dezembro', virtue: 'Proteção do coro dos Principados e força do arcanjo Haniel', start: [11, 28], end: [12, 2] },
  { number: 51, name: 'Hahasiah', choir: 'Principados', archangel: 'Haniel', period: '03 a 07 de Dezembro', virtue: 'Proteção do coro dos Principados e força do arcanjo Haniel', start: [12, 3], end: [12, 7] },
  { number: 52, name: 'Imamiah', choir: 'Principados', archangel: 'Haniel', period: '08 a 12 de Dezembro', virtue: 'Proteção do coro dos Principados e força do arcanjo Haniel', start: [12, 8], end: [12, 12] },
  { number: 53, name: 'Nanael', choir: 'Principados', archangel: 'Haniel', period: '13 a 16 de Dezembro', virtue: 'Proteção do coro dos Principados e força do arcanjo Haniel', start: [12, 13], end: [12, 16] },
  { number: 54, name: 'Nithael', choir: 'Principados', archangel: 'Haniel', period: '17 a 21 de Dezembro', virtue: 'Proteção do coro dos Principados e força do arcanjo Haniel', start: [12, 17], end: [12, 21] },
  { number: 55, name: 'Mebahiah', choir: 'Principados', archangel: 'Haniel', period: '22 a 26 de Dezembro', virtue: 'Proteção do coro dos Principados e força do arcanjo Haniel', start: [12, 22], end: [12, 26] },
  { number: 56, name: 'Poiel', choir: 'Principados', archangel: 'Haniel', period: '27 a 31 de Dezembro', virtue: 'Proteção do coro dos Principados e força do arcanjo Haniel', start: [12, 27], end: [12, 31] },
  { number: 57, name: 'Nemamiah', choir: 'Arcanjos', archangel: 'Michael', period: '01 a 05 de Janeiro', virtue: 'Proteção do coro dos Arcanjos e força do arcanjo Michael', start: [1, 1], end: [1, 5] },
  { number: 58, name: 'Ieialel', choir: 'Arcanjos', archangel: 'Michael', period: '06 a 10 de Janeiro', virtue: 'Cura da tristeza e discernimento lúcido', start: [1, 6], end: [1, 10] },
  { number: 59, name: 'Harahel', choir: 'Arcanjos', archangel: 'Michael', period: '11 a 15 de Janeiro', virtue: 'Proteção do coro dos Arcanjos e força do arcanjo Michael', start: [1, 11], end: [1, 15] },
  { number: 60, name: 'Mitzrael', choir: 'Arcanjos', archangel: 'Michael', period: '16 a 20 de Janeiro', virtue: 'Proteção do coro dos Arcanjos e força do arcanjo Michael', start: [1, 16], end: [1, 20] },
  { number: 61, name: 'Umabel', choir: 'Arcanjos', archangel: 'Michael', period: '21 a 25 de Janeiro', virtue: 'Proteção do coro dos Arcanjos e força do arcanjo Michael', start: [1, 21], end: [1, 25] },
  { number: 62, name: 'Iah-Hel', choir: 'Arcanjos', archangel: 'Michael', period: '26 a 30 de Janeiro', virtue: 'Proteção do coro dos Arcanjos e força do arcanjo Michael', start: [1, 26], end: [1, 30] },
  { number: 63, name: 'Anauel', choir: 'Arcanjos', archangel: 'Michael', period: '31 de Janeiro a 04 de Fevereiro', virtue: 'Proteção do coro dos Arcanjos e força do arcanjo Michael', start: [1, 31], end: [2, 4] },
  { number: 64, name: 'Mehiel', choir: 'Arcanjos', archangel: 'Michael', period: '05 a 09 de Fevereiro', virtue: 'Proteção do coro dos Arcanjos e força do arcanjo Michael', start: [2, 5], end: [2, 9] },
  { number: 65, name: 'Damabiah', choir: 'Anjos', archangel: 'Gabriel', period: '10 a 14 de Fevereiro', virtue: 'Proteção do coro dos Anjos e força do arcanjo Gabriel', start: [2, 10], end: [2, 14] },
  { number: 66, name: 'Manakel', choir: 'Anjos', archangel: 'Gabriel', period: '15 a 19 de Fevereiro', virtue: 'Proteção do coro dos Anjos e força do arcanjo Gabriel', start: [2, 15], end: [2, 19] },
  { number: 67, name: 'Eiael', choir: 'Anjos', archangel: 'Gabriel', period: '20 a 24 de Fevereiro', virtue: 'Proteção do coro dos Anjos e força do arcanjo Gabriel', start: [2, 20], end: [2, 24] },
  { number: 68, name: 'Habuhiah', choir: 'Anjos', archangel: 'Gabriel', period: '25 a 29 de Fevereiro', virtue: 'Proteção do coro dos Anjos e força do arcanjo Gabriel', start: [2, 25], end: [2, 29] },
  { number: 69, name: 'Rochel', choir: 'Anjos', archangel: 'Gabriel', period: '01 a 05 de Março', virtue: 'Proteção do coro dos Anjos e força do arcanjo Gabriel', start: [3, 1], end: [3, 5] },
  { number: 70, name: 'Jabamiah', choir: 'Anjos', archangel: 'Gabriel', period: '06 a 10 de Março', virtue: 'Proteção do coro dos Anjos e força do arcanjo Gabriel', start: [3, 6], end: [3, 10] },
  { number: 71, name: 'Haiaiel', choir: 'Anjos', archangel: 'Gabriel', period: '11 a 15 de Março', virtue: 'Proteção do coro dos Anjos e força do arcanjo Gabriel', start: [3, 11], end: [3, 15] },
  { number: 72, name: 'Mumiah', choir: 'Anjos', archangel: 'Gabriel', period: '16 a 20 de Março', virtue: 'Finalização bem-sucedida de ciclos e renascimento', start: [3, 16], end: [3, 20] },
];

const chaveDia = (mes: number, dia: number) => mes * 100 + dia;

/** Anjo guardião pela data de nascimento (dia e mês). */
export function anjoDoNascimento(day: number, month: number): GuardianAngel {
  const k = chaveDia(month, day);
  const found = ANJOS_72.find((anjo) => {
    const ini = chaveDia(anjo.start[0], anjo.start[1]);
    const fim = chaveDia(anjo.end[0], anjo.end[1]);
    return ini <= fim ? k >= ini && k <= fim : k >= ini || k <= fim;
  }) || ANJOS_72[0];
  const { start: _s, end: _e, ...anjo } = found;
  return anjo;
}

export function calculateCabala(birthDateStr: string): CabalaResult {
  const { day, month, year } = parseAndValidateDate(birthDateStr);

  // 1. Sephirah calculation (reduction of full birth date digits to 1..10)
  const digits = `${day}${month}${year}`.split('').map(Number);
  let sum = digits.reduce((acc, d) => acc + d, 0);
  while (sum > 10) {
    sum = String(sum).split('').map(Number).reduce((acc, d) => acc + d, 0);
  }
  const sephirahIndex = Math.max(1, Math.min(10, sum)) - 1;
  const sephirah = SEPHIROTH[sephirahIndex];

  // 2. Anjo guardião pela tabela tradicional dos 72 anjos (dia e mês de nascimento).
  const foundAngel = anjoDoNascimento(day, month);

  const spiritualGuidance = `Pela sagrada Tradição da Árvore da Vida, a sua centelha vibra sob a esfera de ${sephirah.name}, regida pelo Arcanjo ${sephirah.archangel}. O seu Anjo Guardião (${foundAngel.name}, Coro dos ${foundAngel.choir}) confere a você o dom da ${foundAngel.virtue}. Para abrir caminhos, aja com a dignidade da sua esfera e não se desvie da sua retidão moral.`;

  return {
    methodVersion: 'Cabala-Hermetica-72-Anjos-v2',
    sephirahNumber: sephirah.number,
    sephirahName: sephirah.name,
    divineAttribute: sephirah.attribute,
    rulingArchangel: sephirah.archangel,
    guardianAngel: foundAngel,
    angelicChoir: foundAngel.choir,
    spiritualGuidance,
  };
}
