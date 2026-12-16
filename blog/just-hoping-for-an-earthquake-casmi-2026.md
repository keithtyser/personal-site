---
title: "Just Hoping for an Earthquake"
description: "My team finished 2,443rd of 7,275 on the public leaderboard of Enveda CASMI 2026 and 4th on the private leaderboard, for a gold medal and a $7,000 prize. It took about ten versions of local validation to get there."
date: 2026-12-16
toc: true
---

When Enveda CASMI 2026 closed on December 14, my team was 2,443rd out of 7,275 on the public leaderboard. A few minutes later, the private leaderboard came out, and we were 4th.

Every Kaggle competition scores submissions on a hidden test set. During the competition, Kaggle shows each team a score on only part of that set. In CASMI, that part was about 31% of the test set. The ranking that it makes is the public leaderboard.

The final ranking uses the other 69%, and nobody sees it until the competition ends. That ranking is the private leaderboard. Before the end, each team picks two submissions. Kaggle ranks the team by the better private score of the two.

When the private leaderboard is very different from the public one, Kagglers call it a shakeup. Ours moved my team, Jensen's mole(cule)s, up 2,439 places.

4th place is a gold medal and a $7,000 prize. It's my fourth gold. Grandmaster, Kaggle's top rank for competitors, needs five golds, and one of them must be solo. I won my solo gold at ROGII, so I'm one gold away. This gold also moved me to 91st in Kaggle's competition rankings, my first time in the top 100.

This is the third time this year that a private leaderboard has moved me a long way. At ROGII, I went from 79th on the public leaderboard to 14th on the private one. In ARC-AGI-2, my team went from 32nd to 16th.

The CASMI jump was much bigger. I knew that a lot of the teams above us probably had scores that wouldn't hold up on the private leaderboard. But I never expected top 10, let alone top 5 and prize money. I'd be lying if I said I had faith.

Our solution is in our [Kaggle writeup](https://www.kaggle.com/competitions/enveda-CASMI26-molecule-id-mass-spectra/writeups/casmi-2026-4th-place-solution). This post is about the weeks far outside the medals and the work that made the jump possible.

## Kaggle replaced video games

Kaggle has replaced video games for me. Every competition is a new game, or a new level. The leaderboard is the score, and climbing it is the reward.

That's why the bad stretches are hard. In CASMI, our own measurements improved for weeks, and our public score barely moved. When that happens, it feels like you're doing something wrong. Sometimes you are. A flat score far outside the medals is demoralizing, and CASMI gave me weeks of it.

## The task

The task was to identify a molecule from its mass spectrum. A mass spectrometer breaks a molecule into fragments and measures the mass of each fragment. The spectrum is the list of those masses and how strong each one is.

For each spectrum, we gave a ranked list of up to 25 candidate structures. The score for one molecule depends on where the right structure is on the list. If it's first, the molecule earns 1. If it's third, the molecule earns 1/3. If it isn't on the list, the molecule earns zero. The competition score is the average over all of the test molecules.

The test molecules came in three kinds. Some had reference spectra in a public spectral library. Some were in a large chemical database such as PubChem, but had no reference spectra. Some were new and in neither.

Our pipeline found candidate structures in two ways. It searched chemical databases. It also used a model that writes new structures from the spectrum, which we called the generator. For a new molecule, only the generator can find the right answer, because no database has it.

Our final pipeline had two stages. The first stage found candidates in both ways and ranked them. The second stage blended scores from several more models to rerank those candidates.

## Why the public leaderboard misleads

Kaggle allowed each team five submissions a day. Each submission got a public score from the same 31% of the test set. Thousands of teams tried changes and kept the changes that raised their public score.

Some of those changes help only on that 31%. With enough tries, a team finds settings that fit the public molecules by chance. The public score goes up, and the private score doesn't. This is called overfitting the public leaderboard.

Public notebooks spread the problem. A public notebook is a complete solution that its author shares with everyone. Many teams copy one, change a few settings, and submit it. In November, the best CASMI notebook scored 0.509 on the public leaderboard. By the last week, the most popular ones scored 0.531 and 0.532, and one of them had 410 copies.

After the close, 1,677 teams had a public score of exactly 0.531 or 0.532. That's 23% of the field. Our best was 0.526, and the bronze cutoff was 0.532.

## Local validation

The fix for a misleading public score is to measure your own. The competition gave us training data, about 500,000 spectra with known answers. You take some of those molecules and hold them back, so that you never train on them. Then you run your pipeline on them and score the results yourself. This is called local validation.

Local validation has two advantages over the public leaderboard. You can use more molecules than the public leaderboard has, and nobody else tunes on your molecules. But it helps only if it measures the same thing as the private leaderboard.

I always build local validation before anything else. In CASMI, it took about ten versions before ours measured the right thing.

## Ten versions of local validation

Each version made a prediction, and the public leaderboard checked it. These are four of the misses:

| When | Local validation said | Public leaderboard said |
|---|---|---|
| Early November | My first pipeline would score 0.42 | 0.14 |
| Late November | A new pipeline was 0.063 better than a submission that scored 0.450 | 0.422 |
| November 28 | We could compare the best public notebook with our pipeline | Nothing. The comparison was useless |
| December 10 | Our best version yet would score 0.517 | 0.498 |

The November 28 miss taught us the most. The 0.509 public notebook used pretrained models. A pretrained model is a model that someone else trained on a large dataset and then shared.

We wanted to know where the public notebook beat our pipeline. So we ran it on the same 371 held-back molecules that we used to test our own pipeline. The run took hours. Then we found that the notebook's pretrained models had trained on the full CASMI training data. Our 371 molecules came from that training data, so the public models had already seen the answers.

The problem was bigger than one notebook. Many strong pretrained models for mass spectra learned from open spectral libraries. Those libraries overlap with the molecules that people use for validation. If you add such a model to your pipeline, your local score goes up on molecules that the model has seen. It doesn't go up on new molecules.

We rebuilt local validation around those failures:

- One molecule can have many spectra in the training data. If some of its spectra are in training and others are in validation, a model can memorize the molecule. So we grouped the training spectra by structure, and we kept all spectra of a structure on the same side.
- We trained our own scoring models inside that split, so none of them was scored on a structure that it trained on. We couldn't do the same for the pretrained models that we used. Their training data probably overlapped with our validation molecules, and we had no way to remove that overlap.
- We weighted the three kinds of molecules equally. 84% of our validation molecules were the database kind, so a plain average mostly measured that one kind. We didn't know the mix in the private test set.
- We kept 635 molecules apart as a replay set for the final decisions.
- We stopped asking local validation to predict our public score. We used it only to compare our ideas with each other.

The last change was hard for me to accept. I wanted local validation to predict our score within 0.01, and I pushed for that until the last week. We never got it. By the end, local validation could rank our own ideas most of the time. That was enough.

## Clicking the lower number

At the end of November, our best public score was 0.515. That submission was the 0.509 public notebook with some of our models added. We also had our own pipeline, which we built from scratch with nothing from the public notebooks. We called it the clean pipeline, and its best public score was 0.450.

We stopped working on the public notebook and put everything into the clean pipeline. We had two reasons. First, the clean pipeline was the one that we could keep compliant with the competition rules. Second, I suspected that the public notebooks were overfitting the public leaderboard.

I couldn't prove the second reason at the time. Our local validation wasn't good enough yet, and the leak had ruined our comparison. So for two more weeks, we submitted scores below a notebook that anyone could copy. The clean pipeline didn't pass 0.515 until December 13.

The private scores show what we couldn't see. This chart has 113 of our submissions, each with a public score of at least 0.35:

<figure>
  <picture>
    <source media="(max-width: 640px)" srcset="/blog/images/casmi-public-vs-private-mobile.svg">
    <img src="/blog/images/casmi-public-vs-private.svg" alt="Scatter plot of public score against private score for 113 of our CASMI 2026 submissions. Our clean pipeline, 81 green dots, sits just under the dashed line where private equals public, with a median drop of 0.04. Submissions built on public notebooks, 23 amber dots, sit far below it, with a median drop of 0.12. A diamond marks the public notebook with 410 copies at the end of the competition, which we never submitted. It scored 0.532 public and 0.370 private. Our final pick scored 0.526 public and 0.465 private and placed 4th." loading="lazy">
  </picture>
  <figcaption>Each dot is one submission from our team. The diamond is the public notebook with 410 copies, from the end of the competition. We never submitted it. The median submission built on a public notebook lost 0.12 from its public score. The median clean pipeline submission lost 0.04.</figcaption>
</figure>

The unmodified public notebook scored 0.509 on the public leaderboard and 0.362 on the private one. Our version of it, at 0.515, scored 0.366. In that same week, the clean pipeline scored in the low 0.40s publicly, and some of those submissions scored 0.40 privately. On the private leaderboard, we were already ahead. By the close, the notebook with 410 copies scored 0.532 publicly and 0.370 privately. That's below all six of our final candidates.

## The last day

Each of our submissions took eight to ten hours to score. We needed every score before we picked our final two, so our last five submissions went in early on the last day.

These are six of our candidates for the final two. B is from the day before. E and F are high-risk submissions. They shift the ranking toward the generator's candidates, and we tuned them on a simulated test of new molecules.

| Submission | Public score |
|---|---|
| A. Our main blend | 0.526 |
| B. A more cautious blend that uses more models | 0.524 |
| C. A, with more database weight when the first stage was unsure | 0.523 |
| D. A blend that uses rank positions for half of its score | 0.513 |
| E. High risk, small shift toward the generator | 0.443 |
| F. High risk, large shift toward the generator | 0.439 |

A was our best public score of the competition, and it still wasn't a medal.

If you're in the gold range at the end of a competition, you hope there's no shakeup. Where we were, you hope for an earthquake. I told my team to hope for an earthquake. I also told them that silver was the best case and no medal was the worst case. We already had no medal.

Which two would you pick?

<details>
<summary>Show the private scores</summary>

| Submission | Public score | Private score |
|---|---|---|
| A. Our main blend | 0.526 | 0.465 |
| B. A more cautious blend that uses more models | 0.524 | **0.476** |
| C. A, with more database weight when the first stage was unsure | 0.523 | 0.464 |
| D. A blend that uses rank positions for half of its score | 0.513 | 0.464 |
| E. High risk, small shift toward the generator | 0.443 | 0.400 |
| F. High risk, large shift toward the generator | 0.439 | 0.397 |

</details>

We picked A and E. I thought A had the stronger local validation results, and it had the higher public score, so it won on both. We considered B too. But B was close to A, and we wanted two picks that weren't strongly correlated.

E was a lottery ticket. Kaggle counts only the better of the two picks, so E couldn't lower our result. If the private test set had many new molecules, E could raise it.

Then the private leaderboard came out. A scored 0.465, and we were 4th. I was wrong.

## The whole leaderboard moved

We weren't the only team that moved. Of the 24 teams that won gold, 13 had no medal on the public leaderboard. The winner was 2,379th on the public leaderboard. Of the 2,442 teams above us on the public leaderboard, only 3 finished above us.

<figure>
  <picture>
    <source media="(max-width: 640px)" srcset="/blog/images/casmi-gold-from-public-mobile.svg">
    <img src="/blog/images/casmi-gold-from-public.svg" alt="Strip chart of public leaderboard rank, on a log scale from 1 to 7,275, for the 24 teams that won gold on the private leaderboard. 6 were in the public gold zone, 4 in the silver zone, 1 in the bronze zone, and 13 had no medal on the public leaderboard. The winner was ranked 2,379th publicly and we were 2,443rd." loading="lazy">
  </picture>
  <figcaption>Each dot is one of the 24 gold teams, placed at its rank on the public leaderboard. The zones are the public medal zones.</figcaption>
</figure>

Public notebook scores fell too. Of the 1,677 teams at exactly 0.531 or 0.532, 3 won gold.

## What the private scores showed

E was a bad pick. Our replay set had only 23 new molecules, which is too few to judge a change. So we simulated more of them. We took known molecules and removed the score that the database search gave each right answer. We also kept only the molecules where the generator had already proposed the right structure.

In that simulation, F scored 0.670 and D scored 0.127. On the private leaderboard, F scored 0.397 and D scored 0.464. The simulation rewarded big shifts toward the generator. It never measured the cost when a shift pushed a correct database answer down the list. We trusted a simulation that we hadn't checked against real data.

B would have been better than A. It scored 0.476 on the private leaderboard, and on its own it would have placed 3rd.

## It happened in ARC-AGI-2 too

My ARC-AGI-2 team was in the gold range on the public leaderboard for a while. In the final week, other teams passed us, and we ended at 32nd. Our local validation kept improving. We found and fixed real problems, including runs that collapsed about an hour after they started. Our public score still didn't move.

On the private leaderboard, we went up 16 places to 16th and won gold. The submission that won it scored 69.72 publicly and 80.00 privately.

At ROGII, my local validation tracked the public leaderboard the whole time, so I picked my final submissions with it. A public notebook that many teams copied sat in the bronze range on the public leaderboard. It dropped about 1,000 places on the private leaderboard. I moved up 65 places.

## The golden rule

I spend a lot of time on local validation. When it disagrees with the public leaderboard, I find out why. If I can explain the difference, I go with local validation. Sometimes that means my final pick has a lower public score. That can be hard to do, but it's my golden rule.

In my first gold post, I wrote that I wanted Grandmaster mostly to settle whether any of this was a fluke. I'm one gold away now.
