# Accepted PR Descriptions

The user accepted these descriptions after review.
Use them as examples of length, information selection, and verification text.
Keep the quotations exact.
Find the facts for each new contribution from its own sources.

## tpu-sync #1490

This example connects fixture setup failure with the device count.
It keeps the hardware condition without a table of test counts.

[Source PR](https://github.com/google/tpu-sync/pull/1490)

Title: Allow JAX weight synchronizer tests to run on single-device hosts

````markdown
The shared JAX weight synchronizer fixture creates a 2x2 device mesh, so every test fails during setup on hosts with fewer than four devices. This also blocks tests that only use host buffers.

Create meshes only in the tests that need them, and skip those tests when too few devices are available. Give the eight-shard test an eight-device mesh. Remove the in-test `XLA_FLAGS` override so callers can choose the CPU device count.

Ran the full test file against the published `tpu-sync-jax` wheel on CPU with 1, 2, 4 and 8 devices, and on a single TPU v6 lite. Tests passed where enough devices were available and skipped otherwise; the eight-device CPU run had no skips.
````

## tpu-sync #1491

This example gives the return value, wait procedure, and test scenarios for an asynchronous API.

[Source PR](https://github.com/google/tpu-sync/pull/1491)

Title: Return a future from JAX WeightSynchronizer.d2h()

````markdown
JAX `WeightSynchronizer.d2h()` waits for the device-to-host copy and returns `None`, even though the backend is asynchronous. Return its existing `RaidenFuture` so callers can do other work while the copy runs:

```python
copy = synchronizer.d2h()
# Do work that does not read or modify these weights or their staging buffers.
copy.wait()
```

`d2h().wait()` preserves the previous blocking behavior and reports asynchronous copy errors. `get_host_buffer()` now waits for the requested layer before returning its NumPy view. Reading a previously obtained view or completed-copy metrics requires an explicit wait. The benchmarks and metrics tests also wait for completion so they continue measuring and checking completed copies.

Tested future completion, copied data, host-buffer reads, H2D, rebinding and waiting after shutdown on CPU and a single TPU v6 lite, using the extension built from this branch. The full JAX weight synchronizer test file also passed on CPU with eight devices.
````
