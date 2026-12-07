# Historical PR Research

Research date: 2026-11-05.
The sources include project templates, contribution rules, and selected merged changes.
This sample does not give a rule for every contribution.
Before use, read the applicable rules in the target repository.
Do not use these historical notes as present policy.

## SGLang

The [PR template](https://github.com/sgl-project/sglang/blob/main/.github/pull_request_template.md) had sections for motivation, modifications, accuracy, and speed.
It also gave title conventions and optional hardware labels.

- [#48640](https://github.com/sgl-project/sglang/pull/48640) compared a 163-second preliminary check with a benchmark timeout after approximately 3.5 hours.
- [#48588](https://github.com/sgl-project/sglang/pull/48588) listed random values, ties, one-rank top-k values, signed zeros, and short rows.
- That description also identified the untested 16-rank path.
- [#48075](https://github.com/sgl-project/sglang/pull/48075) kept Paint preprocessing, end-to-end measurements, and CPU replay comparisons different.

Keep data that helps the reader examine the change.
Do not copy full experiment histories or automatic CI blocks as a universal format.
Keep available automation markers intact.

## Linux

The [patch instructions](https://docs.kernel.org/process/submitting-patches.html#describe-your-changes) connect the problem, effect on the user, and repair.
Performance claims must have measurements and related compromises.
The description must also work as a commit message.
Email format and signature rules belong to the Linux contribution procedure.

[This change](https://github.com/torvalds/linux/commit/cac037a85c1971ec75c4d3edf5a28af9ec2a089c) identified a stub with an old parameter after a type change.
It used a `Fixes` trailer to identify the earlier fault.
It did not add unrelated test statistics.

## PyTorch

The [PR template](https://github.com/pytorch/pytorch/blob/main/.github/PULL_REQUEST_TEMPLATE.md) had different summary and agent sections at the research date.
The summary was for human authors only.
Read the applicable [AI policy](https://github.com/pytorch/pytorch/blob/main/AI_POLICY.md) before contribution.
Do not fill a human-only section with generated prose.

- [#201069](https://github.com/pytorch/pytorch/pull/201069) identified numerical ranges, NaN or zero results, and CPU/MPS differences.
- [#201198](https://github.com/pytorch/pytorch/pull/201198) gave inputs with duplicate or zero columns and orthogonality errors before and after the change.

Keep these measurements when they support the numerical conclusion.
Do not apply another project's authorship format automatically.

## JAX

The [PR template](https://github.com/jax-ml/jax/blob/main/.github/PULL_REQUEST_TEMPLATE.md) mainly pointed to CLA, local checks, and AI rules.
It did not specify sections for every description.

- [#42322](https://github.com/jax-ml/jax/pull/42322) stated that `num_shards <= 0` gives `ValueError` instead of division by zero.
- [#42325](https://github.com/jax-ml/jax/pull/42325) connected SciPy's temporary pivot mutation with concurrent H2D reads.

A short description can contain the necessary trigger, behavior, and cause.
A bot as publisher does not make a Copybara contribution a dependency update.
