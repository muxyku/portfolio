## The Problem {#the-problem}

This was a group project with a real client who needed road data for a whole city: lane counts, signs, traffic lights, crossings and so on. Nobody can survey that by hand. Our approach was to combine what's already mapped in OpenStreetMap with what can be seen in street-level photos, and to use vision-language models to read the photos.

I built the ML side: the pipeline that goes from the client's road network to the final dataset, plus the tests, the model comparison and a review of the risks in our design.

## How It Works {#how-it-works}

1. **Roads.** Load the client's GeoJSON (an area or their own road network) and match each link to OpenStreetMap, carrying over its tags. Segments are split wherever the lane count, one-way status or name changes.
2. **Photos.** Find Mapillary images along each road through its vector tiles and Graph API, then assign each one to a segment. Photos taken against the direction of a one-way road are penalised, since on a dual carriageway the nearest road is often the wrong side.
3. **Views.** Split each 360° panorama into four views (front, right, back, left) aligned to the road, not the camera, so "front" always looks along the street.
4. **Read.** Send each view to a vision-language model with a strict JSON schema for lanes, signs, lights, crossings and bus stops, with a bounding box for every object.
5. **Fuse.** Merge OpenStreetMap, Mapillary's own detections and the model's answers into one table of roads and one of features, each with a confidence score.
6. **Export.** Write Excel (with a data dictionary and sources sheet), Shapefile, GeoPackage and GeoJSON, plus an interactive map for checking the results.

Every step saves a checkpoint, so a run that fails halfway can simply be re-run, and model calls that already succeeded are never paid for twice.

## Locating Objects from Photos {#locating-objects}

A single photo tells you the direction to an object, not how far away it is. So when two or more photos see the same object, the pipeline intersects their sight lines to place it, accurate to about 10 m. When only one photo sees it, the object is placed a fixed distance along that line and labelled as bearing-only, with about 25 m precision, so nobody mistakes a guess for a measurement.

Not every Mapillary image is a 360° panorama. Many are phone or action-camera photos, some with fisheye lenses. Panoramas are split into views; ordinary photos are sent as they are. A fisheye photo's pixel columns don't map cleanly to compass bearings, so only calibrated photos are used for locating objects, and the lens is corrected in the bearing maths.

## The Confidence Score {#confidence}

The confidence score isn't the model's own opinion of itself. Each source (OpenStreetMap, Mapillary, each photo the model read) has a reliability, and the score combines them:

```
confidence = 100 × noisy_or(agreeing) × (1 − 0.5 × noisy_or(disagreeing))
```

The important detail is that the model not seeing a one-way sign counts as no evidence, not as disagreement. Only a real contradiction, like the model counting three lanes where OpenStreetMap says two, lowers the score. On the map, roads are green at 70 and above, orange from 40 and red below that.

## Comparing Models {#comparing-models}

The same 25 views, prompt and answer key were run through four models: a 3B Qwen model running locally through Ollama, GPT-5.4-mini, Gemini Flash and GPT-5.5. I also set up a Colab notebook so anyone could test a local model on a free GPU.

- **Gemini Flash** placed its boxes most precisely, with perfect precision on signs and lights in this set, but it missed more than it found and was slow on the free tier.
- **GPT-5.5** had the best recall on signs and crossings, at about $0.06 per view.
- **GPT-5.4-mini** was by far the fastest (about 2 seconds per view) and cheapest (about $0.003), but invented objects and placed boxes loosely.
- **The local Qwen model** was free and private, but took about a minute per view on a laptop CPU and got lane directions wrong on two-way roads.

No single model was best at everything, which is why the pipeline keeps the provider configurable and the comparison repeatable.

## Testing and Cost Control {#testing}

The README walks through seven levels of testing, each only needing the previous one to pass: offline tests on synthetic data with a mock model, an environment check, live smoke tests, a step-by-step run on a small area, a capped model trial, a full run, and finally accuracy against hand-labelled views. The offline suite runs the whole pipeline in about five seconds without keys or internet.

Calls scale with segments × photos per segment × views per photo, so the cost is worked out from measured tokens per view rather than guessed. The pipeline also handles Gemini's free-tier rate limits and falls back across Overpass servers when one is down.

## Reviewing the Design {#reviewing-the-design}

While building it, I wrote a review of the ML section of our report, listing the decisions we needed from the client and the risks in the plan. A few of them changed the design:

- The cost estimate counted 40,000 images, but four views per panorama means 160,000 model calls.
- There was no ground-truth plan, so I added a labelling sheet and an evaluation command for per-class precision and recall.
- The SDK we planned to use was unmaintained, so the pipeline calls Mapillary's API directly.
- OSMnx drops turn-lane tags by default and merges segments with different lane counts, so both were fixed.
- The data inherits OpenStreetMap's ODbL and Mapillary's CC BY-SA licences, which the client needed to know.

## Known Issues

- Imagery is patchy: in the Punggol sample only 14 of 85 road segments had any photos, so most values there still come from OpenStreetMap alone.
- The model comparison used a small test set of 25 views, and Gemini had only answered 20 of them when the scorecard was saved.
- Every model struggled with recall on traffic lights and crossings, so the hardest attributes are still best treated as "nice to have".
- The confidence weights are a starting point. They still need calibrating against labelled data, so a score of 80 actually means about 80% correct.
