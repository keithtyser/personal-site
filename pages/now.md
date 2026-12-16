---
title: Now
description: What I'm working on right now, plus a log of what came before.
updated: 2026-12-16
toc: false
---

What I'm working on this month. Inspired by Derek Sivers' [/now page](https://nownownow.com/about) convention, with a twist: when this page gets updated, the old snapshot moves down into the [log](#log), so you can scroll back through time.

## Working on

[Enveda CASMI 2026](https://www.kaggle.com/competitions/enveda-CASMI26-molecule-id-mass-spectra) is official. Kaggle finalized the results, and our team, Jensen's mole(cule)s, finished **4 / 7,275** for a **gold medal** and a $7,000 prize. We jumped 2,439 places from the public leaderboard to the private one. It's my fourth gold, one away from Grandmaster, and it moved me to rank **91 / 231,440**, my first time in the top 100. Our writeup is [4th Place: Gated Multi-Modal Ranking & Bidirectional Reranking](https://www.kaggle.com/competitions/enveda-CASMI26-molecule-id-mass-spectra/writeups/casmi-2026-4th-place-solution).

The [Halo competition](https://whitecircle.com/halo/competition) is over too. Son Pham and I post-trained Inkling-2-Mini to solve tabular prediction tasks in plain Python. Our submission is in, and the results aren't out yet. Everything we released is in [Post-Training Inkling-2-Mini to Complete Tabular Prediction Tasks in Plain Python](https://huggingface.co/spaces/keithtyser/halo-inkling-ml-scientist).

Now I'm focused on two Kaggle competitions.

### [Name That LLM](https://www.kaggle.com/competitions/name-that-llm)

Identify the model behind a piece of text. I'm currently 31st of 9,944.

### [Generalist Gaming Agent](https://www.kaggle.com/competitions/generalist-gaming-agent)

Build an agent that can play games it has never seen. I'm currently 7th of 2,863, and a lot of the ARC-AGI-3 work translates well to it.

## Thinking about

How many competitions I can really run at once. Thank god for agents, because they make it possible to manage several, but it's still difficult. I think 2 is the max you can fully focus on at once. Tokens and compute are the constraint.

## Log

Past snapshots of this page, newest first.

### Dec 16, 2026

Kaggle finalized **Enveda CASMI 2026**: **4 / 7,275**, a **gold medal** and a $7,000 prize. That puts me at 4 gold, 3 silver, and 6 bronze, rank **91 / 231,440**. The **Halo competition** is over, and we're waiting on results. Research release: [Post-Training Inkling-2-Mini to Complete Tabular Prediction Tasks in Plain Python](https://huggingface.co/spaces/keithtyser/halo-inkling-ml-scientist). Before this update the CASMI results were still preliminary and I was focused on Halo, with Name That LLM, Generalist Gaming Agent and Santa 2026 planned.

### Dec 15, 2026

**Enveda CASMI 2026** is over. Our team, Jensen's mole(cule)s, finished **4 / 7,425** on the preliminary private leaderboard, up 2,516 places from the public one. 4th place comes with a $7,000 prize, pending Kaggle's verification. Writeup: [4th Place: Gated Multi-Modal Ranking & Bidirectional Reranking](https://www.kaggle.com/competitions/enveda-CASMI26-molecule-id-mass-spectra/writeups/casmi-2026-4th-place-solution). I also published [Half the Experts, 6x the Tokens](/blog/arc-prize-2026-inference-engineering.html) on the inference engineering behind our ARC golds. Before this update I was focused on CASMI with about a week to go and on the Halo competition, with Name That LLM, Generalist Gaming Agent and Santa 2026 planned.

### Dec 7, 2026

The **ARC-AGI-2** and **ARC-AGI-3** private leaderboards came out, and we got **gold in both**: **11 / 4,923** in ARC-AGI-3 with Team Turducken, and **16 / 3,543** in ARC-AGI-2, up 16 places from the public leaderboard. That puts me at 3 gold, 3 silver, and 6 bronze, rank **184 / 229,052**. Writeup, paper and video: [ARC Prize 2026: ARC-AGI-2 and ARC-AGI-3](/blog/arc-prize-2026-arc-agi-2-and-arc-agi-3.html). **Gemma 4 Developer Agent** ended with an average result and a paper-track submission. Before this update I was waiting on the ARC private leaderboards (5th in ARC-AGI-3 and 32nd in ARC-AGI-2 on the public ones), starting Gemma 4 Developer Agent and Enveda CASMI, with Name That LLM and Verifiable Quantum Circuit Compilation planned, and thinking about how half of Flash Next's experts could be deleted with almost no loss.

### Nov 3, 2026

**Pokémon TCG AI Battle** is over. Competing solo, I finished **210 / 6,807** for a **silver medal** with a 300M-parameter model trained with behavioral cloning and PPO.

**Kaggriculture** is over too. Our five-person team, QQ Farming, finished **302 / 10,148** for another **silver**. It was a very frustrating competition, but I keep learning more about RL and self-play PPO. What I learned across Orbit Wars, Pokémon, and Kaggriculture is in [Three Simulation Competitions and Three PPO Mistakes](/blog/three-simulation-competitions-three-ppo-mistakes.html). Kaggriculture was also my first time on a team, and it was fun. I don't know if I'll ever compete solo again. I already have my solo gold, so going solo now is mostly a disadvantage. A team means more compute, more ideas, more experiments, more everything, and it's great networking. That puts me at 1 gold, 3 silver, and 6 bronze.

**ARC-AGI-2** and **ARC-AGI-3** closed on Nov 2 after taking over the last month, and I'm super happy to finally be done. On the public leaderboards my team is **5 / 5,070** in ARC-AGI-3 (gold range) and **32 / 3,626** in ARC-AGI-2 (silver range). Winners and the private leaderboard come out December 4. In a perfect world we keep gold in ARC-AGI-3 and a shakeup somehow lifts us into gold in ARC-AGI-2. Overall it was a fun competition. I learned a lot about inference engineering and more about RL (GRPO and RLVR), and I got to use B300s for the first time. I might do a writeup. Before this update I was heading into Pokémon TCG, with ARC-AGI-2 and ARC-AGI-3 planned, and thinking about whether one great general agent harness beats specific harnesses per task.

### Aug 7, 2026

**ROGII Wellbore Geology Prediction** is over. I finished **14 / 6,125** solo for my first Kaggle **gold medal**, climbing 65 places on the private leaderboard from 79th. 607 experiments across 16 focused days, grinding CV down from a 11–15 baseline to 6.2518. That puts me at 1 gold, 1 silver, and 6 bronze, rank **311 / 212,364**, one silver away from Competitions Master. Writeup: [My First Kaggle Gold](/blog/my-first-kaggle-gold-rogii-2026.html).

The **2x RTX PRO 6000 AI workstation** is finished and comes off this page. Threadripper PRO 9965WX, two RTX PRO 6000 Blackwell Max-Q cards, 192 GB of VRAM, 192 GB of ECC system memory, running vLLM eval servers, SFT and LoRA training, behavioral cloning, PPO, and Kaggle work. The build, benchmarks, fan-curve fix, and early problems are in [My 192 GB Blackwell AI Workstation](/blog/my-192gb-blackwell-ai-workstation.html). **Forgewright** and **Model Forge** also come off; I am not actively building on either right now. **ARC-AGI-2** and **ARC-AGI-3** move to planned. Before this update I was resetting after NeuroGolf and getting the workstation busy.

### Jul 15, 2026

**NeuroGolf 2026** is over. I finished **97 / 3,061** with **7,496.25** for my first Kaggle silver medal, competing solo. The last week became an all-consuming loop of ONNX graph golf, agent orchestration, local evaluation, public-candidate screening, and slow submission queues. Before this update I was sitting at 154th, just outside the silver cutoff, and trying to justify the time and tokens already invested. The final push got me safely across the line and into the top 100.

### Jul 13, 2026

**Orbit Wars** is over. Finished **348 / 4,729** for a **bronze medal**, which I'm pretty happy with given it was a heuristic-only agent. I never got a stable RL training pipeline working, so self-play didn't pan out, but I learned a lot trying. That puts me at **6 bronze medals** and rank **1,042 / 210,359** on Kaggle. Still no silver or gold; Kaggle is brutal. Before this update the active slate was Neurogolf plus Orbit Wars, plus Forgewright and Model Forge. If time allows later I may try the new Pokémon TCG agent competition.

### Jun 15, 2026

Main focus was **Neurogolf 2026**, with **Orbit Wars** still active (self-play RL; humbled after ~100M samples just starting to beat the tutorial bot). Building **Forgewright** and **Model Forge**. Reading *The Alignment Problem*. Thinking about detecting agentic AI activity for cyber defense.

### Jun 10, 2026

The **NVIDIA Nemotron Model Reasoning Challenge** ended and it didn't go how I'd hoped: 658 out of 4,354 teams, no medal, and my score slipped from 0.86 on the public leaderboard to 0.85 on the private one. It was one of the most frustrating competitions I've ever entered. I never broke that 0.86 plateau no matter what I threw at it: reverse-engineered puzzle generators, deterministic chain-of-thought traces tuned to a token budget, LoRA sweeps on the hybrid Mamba/MoE model, RL where supervised finetuning had clearly stalled. Hundreds of teams piled up at 0.86 because the public recipe was that good, and the top score was 0.92. It was addicting in the way only a hard plateau can be. I burned a lot of GPU hours and learned a lot, and I expect to learn more once the top teams publish their solutions. Also competing in **Orbit Wars** with self-play RL, and building **Forgewright** and **Model Forge**.

### Apr 18, 2026

Three Kaggle competitions in parallel: the **Nemotron Model Reasoning Challenge** (fine-tuning Nemotron-3-Nano-30B through Tinker, on the DGX Spark), **Orbit Wars** (bot v23b climbing the public leaderboard from 786 to 968), and **[Neurogolf 2026](https://www.kaggle.com/competitions/neurogolf-2026)**: a swarm of AI agents playing code-golf on the original ARC-AGI v1 public training set, iterating against each other until they converge on the shortest correct program per task. Reading *The Alignment Problem*. Thinking about the information-chaos problem in cyber incident response.

---

*Last updated on the date above. When that date gets stale, so does this page. The log keeps the receipts.*
