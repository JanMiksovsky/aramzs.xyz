This folder uses [Web Origami](https://weborigami.org) to generate just the `/resources/quotes` portion of the site. The goal of this experiment is to verify that: a) Origami can tackle a site at this scale, and b) the code required to do so is concise.

–Jan Miksovsky

## Assessment of the existing architecture

Looking at the existing Eleventy implementation for rendering quotes:

-   This is an extremely complex static site!
-   60+ dependencies
-   The quote pipeline reads and writes the quotes multiple times: 1) read the quotes from Readwise and store as CSV, 2) read the CSV, process it, and write back out to folders under /src/content/resources/quotes, 3) read those folders back in and write out as the final HTML
-   The Eleventy implementation doesn't make the final structure of the site particularly apparent anywhere; understanding the site takes a fair bit of reverse-engineering, and multiple locations must be consulted to determine what is going to end up where.
-   The site's unique design is far enough away from that of a vanilla Eleventy site that the advantages of letting the SSG control the action are diminished. It feels like at least as much dev work is being expended to convince the SSG to create the desired site as the SSG is saving.

## Origami pipeline

The Origami implementation aims to reduce the length of the quote pipeline: the CSV file is read once and multiple quote HTML representations (index page, individual quote page) are rendered directly from that. No intermediate quote representations are written to disk. It's also common in Origami to read data straight from network sources, so it might be possible to eliminate the need for the CSV file but that's out of scope for this experiment.

This approach leans on Origami's support for reading various types of data (such as CSV files), processing folders in bulk, and writing out objects in bulk. This lets the Origami implementation accomplish the same result in less code.

1. The `/bin/enrichers/quotes.js` file is pared down to the `processQuote.js` file in this folder. That JavaScript file exports a single pure function that accepts a raw Readwise data row and returns a corresponding quote data object. Focusing on that task reduces the code to half the original size.
2. The start of `quoteData.ori` applies the above JavaScript function to each row of the CSV with the single line:

```
Tree.map(to-process/readwise-data.csv, processQuote.js)
```

The remainder of that `quoteData.ori` pipeline filters and sorts the data. Note: There are some duplicates in the data; these have been left as is.

Defining the pipeline this way avoids the need to manually invoke the separate `npm run make:quotes` task when quotes have been added.

## Site definition

The object in `site.ori` is a small program that defines the top-level structure of the desired site. That file can be served directly (no build, resources are generated on demand) or it can be used to build the complete set of static files.

That file is not configuring a pre-existing Origami build process — it's a program that defines the entire site from scratch. This is a single entry point to the site definition that can be explored, top-down, to see all the code that will be invoked.

For this experiment, the file defines the `/resources/quotes` tree by loading the quote data and calling two functions:

-   `quoteFolders.ori`: given the quote data from the pipeline, this renders a set of folders for the individual quotes
-   `quoteIndexFolders.ori`: given the same data, this renders a set of folders containing paginated indexes for the quotes

These both use [Origami builtin functions](https://weborigami.org/builtins/) to perform common operations like sorting and pagination. The results from both functions are merged together using the JavaScript `...` spread operator to create the final `/resources/quotes` folder.

The `npm run build:origami` task builds the site to create the static files in a `/build` folder at the project's top level. The build is essentially a copy operation; it copies the virtual tree defined in `site.ori` to the real `/build` folder.

## Templates

To render data to HTML the project uses expressions in `.ori` files. These are all function expressions that accept a data object and return a string using a template literal.

-   `page.ori` is a base template that accepts an object with `title` and `_body` properties
-   `quotePage.ori` accepts a single quote object, renders that quote, and invokes the base template to render the final page
-   `quoteIndexPage.ori` accepts a set of quotes, renders them as a list, and invokes the base template to render the final page

These files use Origami's `Tree.indent` tagged template literal to produce more legible HTML output; if that's not necessary, plain template literals can be used.

Having a template call a custom function in Eleventy requires registering "filters". In Origami, expressions can directly call functions in JavaScript modules with a path. For example, `quoteIndexPage.ori` invokes the `lib/filters.js` module's `dateToFormat` function with: `lib/filters.js/dateToFormat(...)`. This makes all interactions between code explicit.

As an alternative to `.ori` templates, Origami projects can also use JavaScript template literals in `.js` files. An Origami extension also exists for using Handlebars templates; it would be relatively straightforward to create a similar Nunjucks template extension if it were important to preserve the existing templates as is.

The templates currently render only semantic HTML. The remainder of the actual HTML could be filled in using the same techniques. Similarly, no styling is applied; the site's CSS requires processing that would need to be folded into the site definition. Since that processing is independent of the quotes area, it felt out of scope for this experiment.

## Dropping down to JavaScript

Origami files are essentially JavaScript expressions with paths. For performance-critical parts of the process, it would be relatively straightforward to migrate any of the `.ori` files to its standard `.js` equivalent. The resulting `.js` file would be more verbose (perhaps 20-30%) but would have better performance (perhaps 40% faster).

## Evaluation

An earlier experiment compared [Origami vs Astro](https://jan.miksovsky.com/posts/2025/05-02-concise-expressions.html) for building a trivial sample blog. The result of that experiment showed that Origami could do the same work as Astro with less code, far fewer dependencies, and much more direct expression of the developer's intent.

The present experiment looks at a small portion of a much larger, much more intricate site. Based on the progress so far, it seems likely that porting the entire site from Eleventy to Origami would likely result in the same simplification and reduction in source as with the Astro example.

Because the site's existing build process seems to involve multiple steps, it's hard to isolate exactly how much time is dedicated to running Eleventy. On my machine a full build takes approximately 70 seconds; judging from console output, perhaps 20 seconds of that seems to be the actual Eleventy build.

On the same machine, the Origami build of just the `/resources/quotes` area takes 4 seconds. This currently outputs only semantic HTML; full pages might require additional computation and so could take longer.

The full site has roughly 32,000 files, and the quotes area is roughly 9,000 files, or about 28% of the total.

These numbers alone don't provide enough information to determine how long a full Origami build would take but suggest it could be in the same ballpark as Eleventy. 28% of 20 seconds = 5.6 seconds, or very roughly what the Origami build takes now.

A goal of this experiment was to see whether Origami could handle a site at this scale. A challenge with scaling problems is that you can't know ahead of time where the scaling hurdles lie — adding one more file might suddenly cause a build to slow down or break.

That said, reproducing the essential structure of the quotes area went quickly and without significant bottlenecks, so it seems plausible that Origami could handle a project the size and complexity of the complete site.
