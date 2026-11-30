# Mashup layer import spec

`scripts/importMashupLayers.cjs` reads a JSON spec:

```json
{
  "packId": "mashup-core-v1",
  "entries": [
    {
      "entryId": "hd-trumpet",
      "downloadUrl": "https://example.com/trumpet.png",
      "source": {
        "provider": "wikimedia",
        "providerId": "File:Example.png",
        "contributor": "Example",
        "sourcePageUrl": "https://commons.wikimedia.org/wiki/File:Example.png",
        "license": "CC0 1.0",
        "licenseUrl": "https://creativecommons.org/publicdomain/zero/1.0/",
        "licenseType": "cc0",
        "subjectRights": "none",
        "attributionRequired": false,
        "rightsNotes": "Background removed locally."
      }
    }
  ]
}
```

`source` is the full manifest source block. Allowed `licenseType` values for downloads: `cc0`, `public-domain`, `cc-by`, `pexels`, `pixabay`, `unsplash`, `nasa`, `smithsonian-cc0`. `cc-by-sa` is refused. Entries with `licenseType: "pof-original"` are skipped (those files come from `tools/mashup-art/svg`). Downloads are https only, with `User-Agent: PantsOnFireLayerImporter/1.0 (contact: repo owner)`. Raw files (`*.raw.*`) are gitignored.
