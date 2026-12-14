# User testing kit: live transcript

For the Speech Recognition form, sections 5 to 9. **Every table here is empty on purpose.** Fill it only with what real people did and said. The form (21.6, 21.7) calls made-up users, ratings or quotes serious misconduct, also when AI wrote them.

## Who
At least 5 people who match our target user: **lecturers or teaching assistants who record narration for English lecture videos or slides.** Friends who never teach do not count. If you cannot find 5, ask the lecturer for approval first.

Ask before the test, and write the answers down. This is also the proof that the target user and Bu Rina's problem are real (slide 02):

1. What do you teach, and how many lecture videos or narrated slides did you make last semester?
2. How long does recording and fixing the sound take for one video?
3. What do you do when you make a mistake, or when the material changes?
4. Do you write a script first? How?

| User | Role and subject | Videos per semester | Minutes of voice work per video | Their problem, in their words | Agreed to take part (date) |
|---|---|---|---|---|---|
| U1 | | | | | |
| U2 | | | | | |
| U3 | | | | | |
| U4 | | | | | |
| U5 | | | | | |

Use U1 to U5 in the report, not names, unless someone agrees to be named.

## Test, about 15 minutes each
Same laptop, microphone and room for everyone. Open **Live transcript** once before the first person comes, because the first start loads the model. Do not help unless someone is stuck for a minute, and write it down when you do.

| Task | Say this | Watch for |
|---|---|---|
| 1 | "Explain one idea from your course for about a minute, and watch the text." | Do they look at the text? Do they wait for it? Do pale words confuse them? |
| 2 | "Now read this passage out loud." (one passage below) | Wrong words: technical terms, names, numbers |
| 3 | "Turn your explanation into a narration in your own voice." | Do they find **Use it in echo**? Do they correct the text? |

After tasks 1 and 2, copy the six numbers under the transcript. The server also adds them to `api/data/transcripts.csv`, without the words.

| User | Task 1 done alone (yes/no) | Task 2 done alone | Task 3 done alone | Median delay (s) | What we saw |
|---|---|---|---|---|---|
| U1 | | | | | |
| U2 | | | | | |
| U3 | | | | | |
| U4 | | | | | |
| U5 | | | | | |

## Questions
1 = strongly disagree, 5 = strongly agree.

1. **Ease of use:** the live transcript was easy to use.
2. **Responsiveness:** the words came quickly enough.
3. **Transcription quality:** the text was what I said.
4. **Overall satisfaction:** I would use this to prepare a narration.
5. What was the most useful part?
6. What went wrong or confused you?
7. What is missing?

| User | Ease of use | Responsiveness | Transcription quality | Overall satisfaction | Most useful | Problem | Missing |
|---|---|---|---|---|---|---|---|
| U1 | /5 | /5 | /5 | /5 | | | |
| U2 | /5 | /5 | /5 | /5 | | | |
| U3 | /5 | /5 | /5 | /5 | | | |
| U4 | /5 | /5 | /5 | /5 | | | |
| U5 | /5 | /5 | /5 | /5 | | | |
| **Average** | | | | | | | |

With five people, show every score, not only the average.

## Connect it to the measurements
The form wants feedback and measurements combined. One row per problem:

| What users said (how many of 5) | What we measured | What it means | What we would change |
|---|---|---|---|
| | | | |

## Passages to read, also for our accent test
These have technical words, which LibriSpeech does not. With permission, record people reading them, save each as `data/our-speakers/<speaker>-<passage>.wav` with the exact words in a `.txt` file of the same name, and run:

```powershell
python eval/asr_eval.py --clips data/our-speakers --name our-speakers --only clean clean-base
```

`data/` is not in git. Delete the recordings after the project.

1. Today we will compare supervised and unsupervised learning. A classifier needs labelled examples, while clustering finds groups on its own.
2. A spectrogram shows how the energy of each frequency changes over time. The mel scale spaces those frequencies the way people hear them.
3. Gradient descent changes the weights a little after every batch. If the learning rate is too high, the loss jumps around and never settles.
4. The encoder turns the sound into a sequence of vectors. The decoder uses attention to write one token at a time.
5. Word error rate counts substitutions, deletions and insertions, and divides them by the number of words in the reference.
