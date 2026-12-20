# PPE Review

[Русский](README.md) · [Try the video archive](https://morty00933.github.io/ppe-review/#archive) · [Watch the 24-second tour](https://morty00933.github.io/Morty00933/ppe-tour.mp4)

Review mask and hair covering alerts, seek to a video timestamp and record a manual decision. The hosted demo supports manual review only. The video remains in the browser. Use a sample clip for public demos.

In the comparison tab, expand the separate seven-frame example to inspect four episodes across two equipment types. Unclear observations and an empty frame split consecutive detections. This synthetic sequence stays out of the shift log. Run `node tests/episodes.cjs` to check episode boundaries in Python and JavaScript. The browser test with `PPE_TEST_MOCK=1` uses simulated model responses, including an unavailable service and cancellation. Real recognition requires a local model and a separately annotated video.

![Operator review of a sample frame](preview.png)

On five frames from the [sample clip](site/sample.mp4), local Qwen3-VL 4B detected an empty first frame and a lowered mask at seconds 1 through 4. The four alerts formed one episode. Five API calls took 6 minutes 38 seconds in total on a CPU-only container limited to eight CPUs, using Ollama 0.40.25 and one frame per second. This checks the pipeline on one clip. Measuring accuracy requires independent annotated footage from different cameras.

[Compare two prediction sets](https://morty00933.github.io/ppe-review/#compare) on the same annotated frames. Download the eight-frame synthetic fixture to see the JSON format. Import up to 5,000 rows (2 MiB) locally and filter false alarms and missed violations. The dashboard reports binary alert accuracy, precision, recall, F1 and coverage for masks and hair coverings separately. Unclear annotations are excluded. Unclear predictions are treated as no alert and reduce coverage.

Open the sample clip, mark a moment on the filmstrip, then open the event in the [review queue](https://morty00933.github.io/ppe-review/#safety). Click, tap or use the arrow keys to inspect a region. The operator chooses the crop. The model evaluates the full frame. Record a decision and check the shift log or export it to CSV. Camera previews are opt-in and stop when you leave the grid. The profile lets you switch between section-specific, light and dark themes.

Run `docker compose up --build -d --wait` and open [the local archive](http://127.0.0.1:8790/#archive). Stop with `docker compose down`. For automatic analysis, install Ollama on the Docker Desktop host and download the model listed in [the setup guide](README.md). Local inference samples frames and groups adjacent alerts. It does not identify individuals. A clear sample does not prove compliance throughout a recording.

Run `python -B -m unittest discover -s tests` for response validation. Browser checks use Playwright and Chrome. `node tests/recognition.cjs` uses a running model by default. Set `PPE_TEST_MOCK=1` to exercise review, seeking and cancellation with simulated responses instead.
