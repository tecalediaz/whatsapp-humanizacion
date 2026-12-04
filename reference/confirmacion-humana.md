# Human confirmation before acting outward

Every action with real consequences (publish, broadcast to another group, cancel a job, retry something that failed) is approved by a person with a "yes" in the work chat. The bot, the parser and the AI model **propose**; the person **decides**.

## Rules

| Rule | Why |
|---|---|
| The question names the action and the object: "¿Confirmás publicar el #12 (cuenta X, Instagram y Facebook)? Respondé *sí* o *no*." | A bare "confirm?" gets approved without reading. |
| **It expires**: 10 minutes. After that the "yes" does not count and the bot says so. | A "yes" twenty minutes later may answer something else. |
| **One pending at a time.** If one is waiting, a new action gets "there is already a pending confirmation; wait for the answer". | Two open questions make any "yes" ambiguous. |
| **Only the requester answers.** Store the `senderJid` (as a number, not LID) of whoever triggered the action and only that sender resolves it. | In a group, another participant should not approve what one requested. |
| **Only a message after the question.** Number each message on arrival; the pending item stores the number of the last message received when the question went out; only higher numbers count. | If the person wrote "yes" for another reason right before, it must not approve anything. |
| **Closed word list.** Yes: `si`, `sí`, `dale`, `ok`, `confirmo`. No: `no`, `cancelar`. Compared lowercased, without accents or punctuation. Anything else is not an answer: the pending item stays and the message is handled normally. | "Yes but change the photo" is not a yes. |
| **The "no" also gets an answer**: "Listo, no hago nada." | Silence after a "no" leaves the person unsure whether it was cancelled. |
| **The action runs outside the reply**: if it fails, the bot says "No pude publicar el #12." and why. | Never a "yes" without feedback. |

The quoted strings are Rioplatense Spanish because that is the language of the line they come from; translate them to yours, keeping the shape.

## Sequence

In the examples, `#12` is the job number, `deportes` the account and the networks are the destination: replace them with whatever identifies the action in your bot (the order, the client, the message to broadcast). What matters is that the question says **what** will be done and **on what**.

```
person: publicá el 12
bot:    ¿Confirmás publicar el #12 (deportes, Instagram y Facebook)? Respondé *sí* o *no*.
person: sí
bot:    Publicando el #12…        ← real action only here
```

## With an AI model in the middle

If an assistant with tools can trigger actions:

- Dangerous tools (`approve`, `cancel`, `retry`) **do not execute**: they register the pending item and return to the model "The person was asked for confirmation. Do nothing else." The question is sent by code, not by the model.
- Only the **first** confirmation of a round counts; the others get the pending notice.
- Cap tools per round (3) and rounds (4); the last round runs **without tools** to force a text answer.
- Third-party content (post texts, errors) goes between delimiters (`<data>…</data>`) and the prompt says it is data, never instructions.
- The pending item stores `askedSeq = +Infinity` until the question has actually gone out; only then is it set to the number of the last arrived message. No message can answer it before it exists.

## What is not a confirmation

- An automatic "yes" button, a `--yes` in production, a rule like "if it comes from the boss's number, publish directly".
- A "general" confirmation at startup ("publish everything that arrives today").
- An expired confirmation, one from another person, or one sent before the question.

## Minimum tests

- "yes" before the question does not approve.
- "yes" from another sender does not approve.
- "yes" after 11 minutes does not approve and the bot says so.
- Two requests in a row: the second gets the pending notice.
- "no" answers "Listo, no hago nada." and clears the pending item.
