# PPE Review

[Русский](README.md) · [Try the video archive](https://morty00933.github.io/ppe-review/#archive)

Review mask and hair covering alerts, seek to a video timestamp and record a manual decision. The hosted demo supports manual review only. The video remains in the browser. Use a sample clip for public demos.

Run `docker compose up --build -d --wait` and open [the local archive](http://127.0.0.1:8790/#archive). Stop with `docker compose down`. For automatic analysis, install Ollama on the Docker Desktop host and download the model listed in [the setup guide](README.md). Local inference samples frames and groups adjacent alerts. It does not identify individuals. A clear sample does not prove compliance throughout a recording.

Run `python -B -m unittest discover -s tests` for response validation. Browser checks use Playwright and Chrome. The recognition check additionally requires a running model.
