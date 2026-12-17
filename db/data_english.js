// Английский: [раздел, тема, вопрос, варианты, индекс верного, пояснение]
const raw = [
  ['Grammar', 'Present Simple', 'She ___ to school every day.', ['go', 'goes', 'going', 'gone'], 1, 'Present Simple, 3-е лицо ед. числа: she goes.'],
  ['Grammar', 'Present Perfect', 'I have lived here ___ 2010.', ['for', 'since', 'from', 'during'], 1, 'since + момент начала (2010); for + период.'],
  ['Grammar', 'Conditionals', 'If it rains, we ___ at home.', ['stay', 'will stay', 'would stay', 'stayed'], 1, 'Conditional I: If + Present Simple, will + V.'],
  ['Grammar', 'Comparison', 'He is ___ than his brother.', ['tall', 'taller', 'tallest', 'more tall'], 1, 'Короткое прилагательное: tall → taller.'],
  ['Grammar', 'Passive Voice', 'This house ___ in 1900.', ['built', 'was built', 'is built', 'has built'], 1, 'Passive Past Simple: was/were + V3.'],
  ['Grammar', 'Past Continuous', 'I ___ TV when the phone rang.', ['watched', 'was watching', 'am watching', 'have watched'], 1, 'Длительное действие в прошлом, прерванное другим: Past Continuous.'],
  ['Grammar', 'Reported Speech', 'She asked me where I ___.', ['live', 'lived', 'living', 'will live'], 1, 'В косвенной речи после past — сдвиг времён: live → lived.'],
  ['Grammar', 'Future Perfect', 'By next year he ___ school.', ['finishes', 'will have finished', 'finished', 'is finishing'], 1, 'К моменту в будущем — Future Perfect: will have + V3.'],
  ['Grammar', 'Wish', 'I wish I ___ more free time.', ['have', 'had', 'would have', 'will have'], 1, 'После wish о настоящем — Past Simple: I wish I had.'],
  ['Grammar', 'Gerund', 'She suggested ___ to the cinema.', ['to go', 'go', 'going', 'went'], 2, 'После suggest используется герундий: suggested going.'],
  ['Grammar', 'Quantifiers', 'How ___ people came to the party?', ['much', 'many', 'a lot', 'little'], 1, 'people — исчисляемое, значит many.'],
  ['Grammar', 'Quantifiers', "There isn't ___ milk left.", ['some', 'any', 'a', 'many'], 1, 'В отрицании с неисчисляемым — any.'],
  ['Grammar', 'Prepositions', "I'm good ___ maths.", ['in', 'at', 'on', 'for'], 1, 'be good at — быть хорошим в чём-то.'],
  ['Grammar', 'Agreement', 'Each of the students ___ a textbook.', ['have', 'has', 'are having', 'were'], 1, 'Each + ед. число: each of the students has.'],
  ['Word Formation', 'Nouns', 'The teacher gave us a clear ___ of the rule. (EXPLAIN)', ['explain', 'explanation', 'explanatory', 'explaining'], 1, 'Нужно существительное: explanation.'],
  ['Vocabulary', 'Phrasal verbs', 'What does «to look forward to» mean?', ['ждать с нетерпением', 'искать', 'смотреть вперёд', 'забывать'], 0, 'look forward to + -ing — с нетерпением ждать.']
];

export const data_english = raw.map(([taskId, theme, question, options, correct, explanation], i) => ({
  id: i + 1, taskId, theme, question, options, correct, explanation
}));
