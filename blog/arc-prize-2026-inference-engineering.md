---
title: "Half the Experts, 6x the Tokens: Double Gold in ARC Prize 2026"
description: "We made one huge mixture-of-experts model run 6.4 times faster on a single Kaggle GPU and 3 times faster on four L4s, found where more speed stopped helping, and won ARC-AGI-2 gold with a build that ran my reinforcement learning checkpoint."
date: 2026-12-13
toc: true
---

ARC Prize 2026 is over, and both of my teams won gold. Team Turducken finished 11th of 4,923 in ARC-AGI-3. My ARC-AGI-2 team finished 16th of 3,543, after moving up 16 places when the private leaderboard came out. That was a great surprise, and the submission that got us there ran on my reinforcement learning checkpoint. The two golds also moved me up to 184th of 229,052 in Kaggle's competition rankings.

Most of what got us there was inference engineering. On ARC-AGI-3 we took whole-run throughput from 335 to 2,150 tokens per second on one GPU, 6.4 times faster. On ARC-AGI-2 we took a real Kaggle run on four L4s from 295 to 884 tokens per second, 3 times faster. This post is about how we did it, how far it went and where more speed stopped paying off.

The full details are in our [ARC-AGI-3 writeup](https://www.kaggle.com/competitions/arc-prize-2026-arc-agi-3/writeups/public-lb-5th-stuffing-the-turducken) and our [ARC-AGI-2 writeup](https://www.kaggle.com/competitions/arc-prize-2026-arc-agi-2/writeups/16th-place-python-synthesis-geometric-tta-and-3-f), and [this post](/blog/arc-prize-2026-arc-agi-2-and-arc-agi-3.html) collects them with our paper and video. Both competitions were a lot of fun. I'm already looking forward to ARC-AGI-4.

## Same code, half the score

In July I reproduced a public ARC-AGI-3 notebook on my own workstation. I used the same agent code, the same vLLM build and the same system prompt, and I even checked the prompt's hash. The original scored 1.60. Mine scored 0.78.

The only difference was the GPU. The original ran on two B200s, and I ran on one 300 W RTX PRO 6000 Max-Q. On my card, 28% of the model calls ran past the agent's 120-second timeout, and the agent retried them without cancelling the first request. Each game got 56 actions instead of 137.

Up to then, I'd thought of inference engineering as two steps: quantize the model, then add a small draft model for speculative decoding. That's where we started. By November we had deleted half the experts from a huge mixture-of-experts model and written our own 4-bit KV cache kernel. We'd found the same one-character bug in three different agents. And we'd learned that our ARC-AGI-2 runs had been collapsing about an hour in, for weeks, without anyone noticing.

<figure>
  <picture>
    <source media="(max-width: 640px)" srcset="/blog/images/arc-inference-old-vs-new-mobile.svg">
    <img src="/blog/images/arc-inference-old-vs-new.svg" alt="Left: what I thought inference engineering was, two boxes labeled quantize the model and add a draft model. Right: what it turned out to be, a stack of eight layers: fit the model, memory, prefix cache, decode, scheduling, startup, token budget and measurement, each with example techniques." loading="lazy">
  </picture>
  <figcaption>What I thought inference engineering was in May, and what it turned out to be.</figcaption>
</figure>

## Tokens are the budget

Both competitions give your notebook one machine and a hard time limit. ARC-AGI-2 gets 12 hours on four 24 GB NVIDIA L4s. ARC-AGI-3 gets 9 hours on one 96 GB RTX PRO 6000. With the hardware and the clock fixed, throughput decides how many tokens you get, and every other decision is about how to spend them. My July run lost half its score because it got less than half the actions.

We used the same model in both competitions, Qwen3.8 Flash Next. By August I thought it was a really smart model that just needed to be faster, and that if we made it faster, we'd get a really high score. It's a sparse mixture-of-experts model with 512 experts in each layer and 10 active per token. Even at 4 bits it's over 100 GB, so just fitting it was the first problem on both machines. After that, the problems split. On four small GPUs, the hard part was memory and the slow link between the cards. On one big GPU, it was memory bandwidth and how many games we could run at once.

Both stacks started from public work. Daniel Franzen published an ARC-AGI-3 notebook, an SGLang fork and 4-bit weights for this model. Lord Han Solo published a patched vLLM runtime, albucino published a fine-tuned draft head, and Tufa Labs published the agent we used through the summer. We built on all of it.

<figure>
  <picture>
    <source media="(max-width: 640px)" srcset="/blog/images/arc-inference-two-stacks-mobile.svg">
    <img src="/blog/images/arc-inference-two-stacks.svg" alt="Two panels. Left, ARC-AGI-2 on four L4 GPUs for 12 hours: a patched vLLM across four 24 GB L4 GPUs with tensor parallel 4, expert parallel 4 and decode context parallel 2, linked by an int8 all-reduce over PCIe gen3. CPU memory holds the embedding table and recurrent-state checkpoints. 257 of 512 experts kept on average, 3 draft tokens from the built-in drafter, 64 slots with 58 running, bottlenecked on memory and communication, best public score 70.14. Right, ARC-AGI-3 on one RTX PRO 6000 for 9 hours: an SGLang fork on one 96 GB GPU with 32 lanes, 34 games admitted and no GPU-to-GPU traffic. CPU memory holds the embedding table and a 24 GB KV tier. 341 of 512 experts kept, 4 draft tokens with per-lane verify depth, int8 dense layers, bottlenecked on memory bandwidth and concurrency, best public score 56.02. Both use the same model, the same 4-bit expert weights and the same drafter." loading="lazy">
  </picture>
  <figcaption>The same model on two machines. The hardware decided almost everything else.</figcaption>
</figure>

## How far we pushed it

On ARC-AGI-3, whole-run throughput went from 335 tokens per second in August to 2,150 on October 23, on the same RTX PRO 6000. About 1.8 times of that came from moving off a dense 27B model on plain vLLM and onto Flash Next with Daniel Franzen's public notebook. Flash Next only uses 6 to 7 billion parameters for each token, so it's much cheaper to run. The other 3.6 times was serving work on that same model. For every 1,000 tokens it generated, decode time fell from 1,138 to 330 ms, prompt reading fell from 259 to 74 ms, and everything else fell from 255 to 61 ms.

On ARC-AGI-2, a 6-hour Kaggle run on the same four L4s went from 295 tokens per second on October 26 to 884 on October 31. Most of that jump came from fixing a cache collapse, which I'll get to below.

<figure>
  <picture>
    <source media="(max-width: 640px)" srcset="/blog/images/arc-inference-throughput-climb-mobile.svg">
    <img src="/blog/images/arc-inference-throughput-climb.svg" alt="Horizontal bar chart of whole-run generated tokens per second. ARC-AGI-3 on one RTX PRO 6000: 335 in August with a dense 27B model on plain vLLM, 605 on October 1 with Flash Next on the public notebook, and 2,150 on October 23 with the Team Turducken final stack, 6.4 times faster. ARC-AGI-2 on four L4 GPUs on Kaggle: 295 on October 26 before the collapse fix and 884 on October 31 after it, 3.0 times faster." loading="lazy">
  </picture>
  <figcaption>Whole-run throughput at the start and end of each competition. On ARC-AGI-3, the model switch gave about 1.8 times and serving work on Flash Next gave about 3.6 times.</figcaption>
</figure>

None of it came from one trick. In mid-October I merged my team with Son Pham and Mark Barney's team and one more team, and we became Team Turducken. Son's SGLang stack became our production stack, and Son and Slow∞Loop did most of the serving work on it. By the end, the team had tried 191 named speed changes on ARC-AGI-3 and shipped 69. These are the ones I'd reach for first next time, across both competitions:

| Change | Competition | Measured gain |
|---|---|---|
| **Memory and capacity** | | |
| Prune experts by how often the router picks them | ARC-AGI-2 | Kept 257 of 512, same accuracy, 36% more KV cache |
| Prune experts the same way | ARC-AGI-3 | Kept 384 of 512, 22 to 24% more throughput |
| Custom 4-bit KV cache kernel | Both | Cache 1.7 times bigger, decode 5 to 17% faster |
| Store each KV head once, not twice | ARC-AGI-2 | Cache from 590,000 to 965,000 tokens, 16% more throughput |
| Admit requests by expected cache growth | ARC-AGI-2 | 15.5% more throughput, zero preemptions |
| Double the recurrent-state slots on the dense 27B model | ARC-AGI-3 | From 274 to 382 tokens per second |
| Free leftover tensors before sizing the cache | ARC-AGI-3 | 13.6 GiB more cache |
| **Prefix cache** | | |
| Send history back exactly as the model wrote it | ARC-AGI-3 | Cache hits from 14.6% to 68 to 76% |
| Keep a 24 GB copy of the cache in CPU memory | ARC-AGI-3 | 7.5% faster over a whole run |
| Pin recurrent-state checkpoints | ARC-AGI-3 | From 1,787 to 2,160 tokens per second |
| Keep changing data out of the start of the prompt | ARC-AGI-3 | A live file list had cut throughput from 833 to 447 |
| **Decoding** | | |
| int8 dense layers, then int8 activations | ARC-AGI-3 | Decode step about 7% faster, then 3.6% more |
| int8 drafters | ARC-AGI-3 | Accepted tokens per pass from 2.69 to 3.05 |
| Four draft tokens, verify depth set per game | ARC-AGI-3 | From 1,959 to 2,168 tokens per second |
| Retrain the drafter with the serving quantization | ARC-AGI-2 | Accepted tokens per step from 2.871 to 3.023 |
| CUDA graph sizes for mixed steps | ARC-AGI-2 | Mixed steps from 340 ms to 121 to 155 ms |
| Custom int8 all-reduce between the GPUs | ARC-AGI-2 | From 840 to 916 tokens per second |
| Hash images off the scheduler thread | ARC-AGI-3 | Stall from 205 to 8.5 ms per request |
| **Startup** | | |
| Parallel prefetch, unpacked runtime, warm kernel cache | ARC-AGI-2 | Startup from 47 minutes to about 5, score from 42.64 to 47.22 |
| Skip the full SHA-256 check of the weights | ARC-AGI-2 | 9 to 14 minutes saved per run |

Startup belongs on that list because it comes out of the same clock. At about 1,000 tokens per second, every minute of startup costs 60,000 tokens. Cutting it from 47 minutes to 5 raised our score from 42.64 to 47.22 with the same solver, and it's the cleanest win from inference alone in our whole history.

The 4-bit KV cache is the one I'm proudest of. Before the merge I ran my own line on Lord Han Solo's vLLM fork, and vLLM didn't support a 4-bit cache for this model. I thought it was worth trying even if we had to write a custom kernel, and we did. Later we ported it to the ARC-AGI-2 stack too.

A few of the others deserve the full story.

## Deleting half the experts

This was the result that surprised me most. The router barely uses some experts on ARC inputs, so we ran the model over ARC traces, counted how often each layer picked each expert and dropped the least-used ones. Our final ARC-AGI-2 version kept 257 of 512 experts per layer on average. Accuracy didn't change. In one test the full model scored 162, and the pruned one scored 163.4. In exchange, we got a 36% bigger KV cache and faster decode steps.

<figure>
  <picture>
    <source media="(max-width: 640px)" srcset="/blog/images/arc-inference-experts-per-layer-mobile.svg">
    <img src="/blog/images/arc-inference-experts-per-layer.svg" alt="Bar chart of experts kept in each of the 48 layers in the R256 slice. Early layers keep around 300 to 332 of 512 experts. Later layers keep fewer, with the minimum of 148 at layer 31 and 164 at the last layer. The mean is 257." loading="lazy">
  </picture>
  <figcaption>Experts kept in each layer of our pruned ARC-AGI-2 model, out of 512. The later layers needed far fewer.</figcaption>
</figure>

It doesn't work on every model. When we pruned DeepSeek and MiniMax models the same way, they started looping and getting arithmetic wrong. But if your task is narrow, measure the routing before you buy more memory.

## The collapse we didn't see for weeks

By late October our ARC-AGI-2 development-set score kept going up, but the leaderboard was stuck between 66 and 68. On October 25 a build I expected to score 85 or more came back at 66.39. My guess was that it wasn't transferring to Kaggle because we weren't getting the same throughput there.

That guess was right. A teammate spent their own Kaggle GPU quota on a 6-hour diagnostic run. For the first 45 minutes the build ran at 620 to 668 tokens per second. From minute 60 on it ran at about 200, and it never recovered. The prefix-cache hit rate fell from 95% to about 50%.

It was a feedback loop. About 40 minutes in, the KV cache ran out of free blocks, and new requests started taking blocks that held other requests' cached prefixes. On this model, evicting an attention block also throws away the matching recurrent-state checkpoint, so the server had to read the whole prefix again. Those re-reads made each request run longer and hold its memory longer, which caused more evictions.

Our test machine never showed it. Kaggle's L4s had 952 MiB less usable memory than our rented ones. vLLM's usage metric didn't count the protected prefix blocks, so the cache looked less full than it was. And our benchmark only ran for 90 minutes. Our scheduler had also assumed each request held 7 cache blocks, when the real number was about 11. After we fixed the accounting and added a guard that slows admission when the cache fills up, the October 31 run averaged 884 tokens per second, and the hit rate stayed between 94 and 97%.

<figure>
  <picture>
    <source media="(max-width: 640px)" srcset="/blog/images/arc-inference-collapse-timeline-mobile.svg">
    <img src="/blog/images/arc-inference-collapse-timeline.svg" alt="Two panels over 340 minutes of real Kaggle runs. Top: generation throughput. The October 26 build holds about 620 to 668 tokens per second for 45 minutes, then drops to about 170 to 245 for the rest of the run, averaging 295. The October 31 build stays between about 750 and 1,010, averaging 884. Bottom: prefix-cache hit rate. The October 26 build falls from about 95 percent to about 50 percent; the October 31 build stays at 94 to 97 percent." loading="lazy">
  </picture>
  <figcaption>Two real 6-hour runs on Kaggle. The later build also had pruning and other changes, so this compares two stacks, not one fix.</figcaption>
</figure>

## One missing newline

In ARC-AGI-3, the agent plays 110 hidden games live, one action at a time, and every turn resends the conversation so far. If a new request starts with the same tokens as an earlier one, the server reuses its cached work. Change one token near the start, and everything after it has to be read again.

Our agent sent the model's earlier reasoning back on every turn, but with the blank lines stripped out. A blank line is token 271. A single newline is token 198. So on every turn, the resent text stopped matching the cache after about 70 tokens. Fixing it took the hit rate from 14.6% to between 68 and 76%, and median decode speed from 762 to 1,123 tokens per second. Later, Daniel Franzen's public agent turned out to have the same bug, and Son's team found it again in their own build.

<figure>
  <picture>
    <source media="(max-width: 640px)" srcset="/blog/images/arc-inference-prefix-cache-bug-mobile.svg">
    <img src="/blog/images/arc-inference-prefix-cache-bug.svg" alt="Two prompt bars for consecutive turns. The first turn's reasoning contains a blank line, token 271. The agent program resends it with a single newline, token 198. The cached prefix matches only up to that point; everything after it is recomputed on every turn. After the fix, the cache hit rate went from 14.6 percent to 68 to 76 percent." loading="lazy">
  </picture>
  <figcaption>One missing newline broke the cache on every turn.</figcaption>
</figure>

## How far is too far

Speed carried both competitions for a long time, and then it stopped.

On ARC-AGI-3, every change was either exact, with bit-identical output, or lossy, which changes what the model writes. Exact changes shipped on a speed test. Lossy ones had to win full games. Relaxed acceptance taught us why. It lets the model accept a draft token that's close to its own choice but not exact. It was 8 to 26% faster, and blind reviews of single turns found nothing wrong. In full games it scored 49.5 against 58.6. By mid-October, the only quality check I trusted was the model performing the same on the actual games.

Our best public score, 56.02, came on October 23 with the 2,150 tokens per second stack. The 11% of extra speed in that build still bought 3.2 points. After that, every faster build we submitted scored lower: 47.33, 45.49, 49.34, 53.70, 48.37 and 49.88. 3-bit experts reached 2,600 tokens per second at their most aggressive setting, but our offline score fell from 66.2 to 58.7. A trimmed output vocabulary and a trick that rebuilt the cache after trims were faster too, and both scored lower on Kaggle. By November 3 the team agreed that we had traded away too much token quality for speed.

<figure>
  <picture>
    <source media="(max-width: 640px)" srcset="/blog/images/arc-inference-lb-progress-arc3-mobile.svg">
    <img src="/blog/images/arc-inference-lb-progress-arc3.svg" alt="Step chart of the team best ARC-AGI-3 public score from August 18 to October 23: from 2.13 to 7.36 by late September, 12.21 with expert pruning on SGLang, 26.71 with Franzen's public notebook, 32.74 with 4-bit KV and 24 games at once, 39.24 with 384 to 410 experts, 41.69 with 341 experts and verbatim history, 47.25 with exact draft acceptance restored, 52.82 with a 24 GB CPU KV tier and temperature 0.5, and 56.02 with 11 percent more throughput and 34 games admitted." loading="lazy">
  </picture>
  <figcaption>Team best ARC-AGI-3 public score, with the main change behind each step.</figcaption>
</figure>

The most expensive version of this was 2-bit. A native 2-bit expert kernel freed almost 19 GiB and pushed throughput to 2,181 tokens per second, but the model scored 29.6 to 35 offline, against 54.3 at 4 bits. I rented eight B300s for a night to train the loss back with quantization-aware distillation. The plan said 24,000 to 85,000 training tokens per second. We got about 6,000. I couldn't understand how we were only getting 15 to 20 million tokens out of a 4-hour run on B300s. The postmortem was worse. In the two layers we checked, not a single 2-bit weight had changed, because the learning rate was too small to move anything. 3-bit only lost about 7 points, and in hindsight that's where the recovery work should have gone.

ARC-AGI-2 hit the same wall from the other side. After the collapse fix, throughput went from about 680 to about 900 tokens per second, and our public score only went from 69.72 to 70.14. About 30% more speed bought less than half a point.

So how far can it be pushed? For this model on this hardware, the useful limit was around 2,150 tokens per second on one RTX PRO 6000. We could go faster, up to 2,600, but only by making each token worse, and every time we tried, the score went down. On the L4s it looked different. We hadn't made the tokens worse, but the solver had stopped getting much out of more of them. Either way, the next point had to come from somewhere other than speed.

## My RL checkpoint won the gold

That somewhere turned out to be training. Much of my own time went into reinforcement learning, or RL. In ARC-AGI-3, none of our training runs beat the base model on Kaggle. ARC-AGI-2 went differently.

I trained an RL checkpoint for our ARC-AGI-2 solver, and it went into the build that scored 69.72 on the public leaderboard. Our offline tests didn't favor it. On a blind split of 42 held-out tasks, the stock weights solved 36 and the RL checkpoint solved 34. So our other final pick, the 70.14 build, went back to stock weights.

Then the private leaderboard came out and flipped our two picks. The stock-weight build scored 66.94. The build with my RL checkpoint scored 80.00 and won us the gold. That 13-point gap is much bigger than the noise we measured, where the same code submitted twice once scored 5 points apart. The two builds also had different solvers and serving setups, so not every point of it is RL. But the submission that put us in 16th place ran on my checkpoint, and for me that's the biggest win of the competition. It also taught me not to trust a 42-task test over the real thing.

We almost didn't get to see it. Kaggle's queue was so slow that our last submission, with a team-best 70.83 public score, finished after the deadline. If it had finished in time, it would have pushed the 80.00 build out of our final two picks.

## What I'd tell myself in May

1. Do the budget arithmetic first. The hardware, the time limit and the throughput give you a token count, and every decision spends it.
2. Measure memory before speed. KV cache size, recurrent-state slots and how many requests fit at once moved our scores more than any kernel did.
3. Keep prompts cacheable. Only append, keep the history byte for byte, and check the hit rate on every build.
4. Test on the real hardware for the full length of the run. Our rented L4s and our 90-minute benchmark both hid the collapse.
5. Make lossy changes win full games, not spot checks.
6. Know when to stop. Past some point, the token count wasn't our limit. How the model used the tokens was.

## How we worked

AI coding agents wrote most of my code. I used Claude Code, Codex and Antigravity, often several at once, with GPT-6 Pro reviewing their work. My job was to set targets, decide what to try next and check the results. They were fast, and they also made real mistakes. They submitted to Kaggle twice without asking. They predicted 87 to 90 for a build that scored 66. One of them added code tuned to our development set, which inflated our scores until we caught it. You still have to read what they did.

## What's next

If I did this again, I'd build a full-length test on real Kaggle hardware on day one, and I'd spend the first week on memory and caching before writing a single kernel. I also want to write up the RL work properly, since it ended up winning us gold, and the expert pruning too. I still find it strange that you can delete half of a model for a task and lose nothing.

Thanks to my teammates Son Pham, Mark Barney, NT, ngyzly, Slow∞Loop and Ronen Dunlea.
