## The Idea {#the-idea}

Courses on sites like Coursera cost a few hundred dollars a year, but a lot of the material people learn from is already open. We wanted to turn that open material into something as easy to get through as a social feed, for free.

The catch with generating cards from text is that they can be wrong. So the main rule was: every card quotes the exact passage it came from, and that quote is checked against the source word for word. If it isn't there, the card is dropped. You can always tap "Source" to see the passage it came from.

## How It Works {#how-it-works}

1. **Upload.** Paste text, or pick a .md, .txt or .pdf file, then add tags and a licence.
2. **Split.** The text is split into chunks, breaking at headings where possible.
3. **Generate.** Gemini writes short cards and quiz questions for each chunk, each card with a quote. If the faster model is overloaded, it falls back to another one.
4. **Verify.** Every quote is searched for in the source. Cards whose quote can't be found get one retry, then they're dropped. A quiz on a topic with no surviving cards is dropped too, since there'd be nothing to test.
5. **Stream.** Cards appear on screen as they're made, so you watch the bank fill up instead of staring at a spinner.
6. **Review.** New uploads stay pending until someone on the review team approves them.

Checking a quote "word for word" is harder than it sounds with PDFs. The text is normalised first: curly quotes become straight ones, runs of whitespace collapse, soft hyphens are removed, and words split across lines like `photo-``synthesis` are joined back together. It also keeps a map back to the original positions, so the source link lands on the right passage.

## What I Built {#what-i-built}

We split the work into lanes so we wouldn't step on each other's toes, and I had Lane C. These are the parts that were mine.

### Upload

- A two-step upload flow that takes over the full screen on a phone, with a progress bar across the top.
- Reading PDFs directly in the browser, so the word count and length limit apply to PDFs before anything is sent.
- A chip-style tag input.
- Guessing the subject from your tags and title instead of making you pick from a dropdown. It uses a keyword list per subject (science, technology, business and so on), so tagging something "photosynthesis" files it under science.
- The live view while a bank generates, reading the stream of cards as they arrive.

### Discovery

- The topic picker you see on your first visit, and the filter bar for topics, level and tags.
- The feed tabs (Fun facts and Video), a "Learn more" button, and a stepped quiz.
- Random ordering with a seeded shuffle, so the feed is mixed up but doesn't jump around every time the page re-renders.

### Trust

- Reporting cards. Three reports from different devices remove a card from the feed. The database only allows one report per device per card, and the total is recounted rather than incremented, so two people reporting at once can't lose a report.
- Rating a whole bank with a thumbs up or down, shown as an accuracy percentage.

### Stats

- The stats page, which compares the cost of learning here with paying for a course, and shows generation numbers. When there's no real data yet, it shows a dash instead of a zero, so it never displays a number nobody measured.

### Making It Feel Like an App

- A lighter, thumb-friendly pass over the whole mobile layout: a bottom tab bar, swipe-up sheets, toasts and tap feedback.
- The colour theme.

### The Non-LLM Generator

So that teammates could test without an API key, there's a mock generator. The first version simply took the first few "sentences" of each chunk, so credit lines and links became cards, and PDFs broke mid-sentence.

I rewrote it to find actual facts:

- Skip metadata, Markdown and link-only lines.
- Join PDF lines back into paragraphs, since PDF text breaks at every printed line.
- Detect plain-text headings (a short line with no full stop that starts with a capital letter and follows a finished sentence) and use them as topics.
- Split sentences without breaking on abbreviations like "e.g." or on decimals.
- Pick the most fact-like sentences, such as those with definitions, numbers or causes, and give them short headlines.

The card text is copied word for word, so every quote still passes the same check as the real generator.

## Known Issues

- We planned a table of real generation cost and time per bank but ran out of time, so it never got measured numbers.
- The non-LLM generator picks sentences; it doesn't understand them. The cards are accurate, but some are dull.
- Demo mode keeps everything in memory, so it resets on restart and can't back a public site. The real version needs the Supabase database set up.
