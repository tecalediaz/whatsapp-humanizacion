# What NOT to do

This skill is for a line you own serving its own contacts with human pacing. **It is not, and will not be, a guide to evade spam controls.** If someone asks for any of the items below, say so clearly and do not build it; offer the legitimate path (the official WhatsApp Business API, or simply not automating that).

## Forbidden in this skill

| No | Why |
|---|---|
| **Bulk sends** (campaigns, lists, "send it to all contacts"). | It is spam even when the text is polite. For messages at scale there is the official API with approved templates and opt-in. |
| **Writing to whoever did not write first**, except the team members configured as the work chat. | A line that starts conversations with strangers is exactly what the controls look for, rightly. |
| **Rotating numbers, SIMs or sessions** to spread volume. | That is the operational definition of a spam network. |
| **"Anti-ban", "warm-up", "anti-detection" packages** from npm or elsewhere. | They promise what they cannot deliver and in 2026 at least one of them stole the sessions of the users who installed it. Your session is your company's line. |
| **Hiding the automation** (faking the device, tampering with fingerprints, proxies to look like another location, solving captchas). | If the platform detects it, the sanction is worse than the one it tried to avoid. On a captcha or verification, the bot stops and reports. |
| **"Online" presence and automatic read receipts** to "look active". | It does not look active: it leaves the phone without notifications and lies about who read. |
| **Retrying against a block or a 401/403 disconnection.** | Insisting against an explicit refusal is what turns a warning into a closure. |
| **Outward actions without human confirmation** ("if it comes from the boss, publish directly"). | The person is the last barrier against a wrong parser or model. |
| **Storing or showing third-party chats** that reach the line. | Privacy. The bot serves its work chat; the rest is not recorded. |
| **Fixed pacing** ("2 seconds between messages") or **no pacing** in test mode. | A fixed interval is as robotic as none; a fast test mode does not test pacing. |
| **Running two instances with the same session** by copying the credentials folder. | WhatsApp closes one (440) and the line becomes unstable. Two bots are two links. |

## How to answer the request

> "I need to send this to the 3000 contacts in the database."

"With a QR-linked line that is spam and it risks the line; I will not build it that way. If it is really needed at that scale, it is done with the official WhatsApp Business API (approved templates and consent). What I can do is make the bot serve well the people who write to you."

## What yes

Everything else in this skill: one queue, human waits, nothing automatic that lies, a person's confirmation, caps, a brake on blocks, cautious reconnection, and dry tests. With that the line behaves like the person who would be answering it, which is the only "humanization" worth having.
