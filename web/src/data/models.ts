/** Facts and scores of our four models, from their checkpoints and docs/MODEL_INTEGRATION.md.
 * Only real measurements. Use NOT_YET until a score exists. */

const NOT_YET = 'not measured yet';

export const models = [
  {
    name: 'echo-v0',
    lead: 'Our starting point. It learned by copying real speakers, then by turning one speaker into another.',
    good: 'Trained much longer than echo-v1, so it rebuilds speech better.',
    weak: 'It learned to please our own voice checker. That one scores it 0.98, a separate judge only 0.35.',
  },
  {
    name: 'echo-v1',
    lead: 'The same design and recipe as echo-v0, with far less training.',
    good: 'Shows what more training adds.',
    weak: 'It stopped after 3,200 steps. Its number is a name, not a date: it was trained a day before echo-v0.',
  },
  {
    name: 'echo-v2',
    lead: 'A new approach. It practised on what the app really asks for: turning the reading voice into a real speaker.',
    good: 'Ends up closer to the target than to the reading voice more often than echo-v3.',
    weak: 'The result is still not close enough to your voice.',
  },
  {
    name: 'echo-v3',
    lead: 'echo-v2 again, with one change: sounding real counts 8 times more in training.',
    good: 'Sounds most like the target voice of the models we have tested.',
    weak: 'Better, but still not a convincing copy.',
  },
];

export const names = models.map((m) => m.name);

/** 5 sentences in 5 voices, starting from Kokoro as in the app, scored by ResNet. */
export const readingScores = [
  ['Like the target voice ↑', NOT_YET, NOT_YET, '0.32', '0.36'],
  ['Like the reading voice ↓', NOT_YET, NOT_YET, '0.20', '0.23'],
  ['Closer to the target', NOT_YET, NOT_YET, '22 of 25', '19 of 25'],
];

/** 15 pairs, starting from a real recording, scored by ResNet. */
export const conversionScores = [
  ['echo-v0', '0.35', '0.29', '8 of 15'],
  ['echo-v1', NOT_YET, NOT_YET, NOT_YET],
  ['echo-v2', '0.24', '0.38', '1 of 15'],
  ['echo-v3', '0.28', '0.39', '4 of 15'],
  ['kNN-VC (ready-made)', '0.61', '0.17', '15 of 15'],
];

export const parts = [
  ['What is said', 'HuBERT, 768', 'HuBERT, 768', 'XLS-R, 1024', 'XLS-R, 1024'],
  ['Who is speaking', 'Our encoder, 512', 'Our encoder, 512', 'ECAPA, 192', 'ECAPA, 192'],
  ['Generator size', '2.03 M', '2.03 M', '2.00 M', '2.00 M'],
  ['Discriminator size', '0.77 M', '0.77 M', '0.77 M', '0.77 M'],
];

export const training = [
  ['Length', '40 + 20 epochs', '2,000 + 1,200 steps', '30,000 steps', '30,000 steps'],
  ['Matched pairs', 'No', 'No', 'Yes', 'Yes'],
  ['Batch size', '32', '8', '32', '32'],
  ['Learning rate, generator', '0.0004', '0.0004, then 0.0002', '0.0004', '0.0004'],
  ['Learning rate, discriminator', '0.0002', '0.0002, then 0.00015', '0.0002', '0.0002'],
  ['GAN loss weight', '0.125', '0.125', '0.125', '1.0'],
  ['Voice loss weight', '3.0, stage 2 only', '2.5, stage 2 only', 'None', 'None'],
  ['Random seed', '42', '42', '42', '42'],
];
