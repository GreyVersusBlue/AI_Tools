// _fixtures.mjs: the sources the golden is recorded for, shared by _record-golden.mjs and
// format.test.mjs. Every one is invented (example.org, made-up names). Each type has a full
// fixture, then variants that reach the formatters' other branches: an organization author, no
// author, a month typed as a number or an abbreviation, a partial date, empty fields, and text
// that must be escaped (& < > and a no-break space). Append new fixtures at the end; the golden
// is keyed by `name`, so reordering is harmless but renaming one orphans its recorded output.
export const FIXTURES = [
  // book
  { name: 'book-full', type: 'book', fields: { author: 'Rivera, Maya', title: 'The Long Road', publisher: 'Harbor Press', city: 'Boston', year: '2019' } },
  { name: 'book-org', type: 'book', fields: { author: 'National Park Service', title: 'Trails of the West', publisher: 'Example Government Press', city: '', year: '2020' } },
  { name: 'book-noauthor', type: 'book', fields: { author: '', title: 'A Short History of Bridges', publisher: 'Example Press', city: '', year: '2015' } },
  { name: 'book-empty', type: 'book', fields: {} },
  { name: 'book-escape', type: 'book', fields: { author: 'Park, Lena  J.', title: 'Salt & Pepper <Notes> on Taste', publisher: 'Smith & Sons', city: 'Springfield', year: '2011' } },
  { name: 'book-multifirst', type: 'book', fields: { author: 'Okafor, Chidi Ann B.', title: 'Rivers', publisher: 'Sample Books', year: '' } },
  // bookChapter
  { name: 'bookChapter-full', type: 'bookChapter', fields: { author: 'Chen, Wei', title: 'The Roaring Twenties', container: 'An American History Reader', editors: 'Lopez, Ana', publisher: 'Example Press', city: 'Chicago', year: '2018', pages: '45-60' } },
  { name: 'bookChapter-sparse', type: 'bookChapter', fields: { author: '', title: 'Mapping the Coast', container: 'Shorelines', editors: '', publisher: '', city: '', year: '2001', pages: '' } },
  // magazine
  { name: 'magazine-full', type: 'magazine', fields: { author: 'Rivera, Maya', title: 'Why Owls Hunt at Night', container: 'Example Nature', pubMonth: 'March', pubDay: '14', pubYear: '2022', pages: '22-25', url: 'https://www.example.org/owls' } },
  { name: 'magazine-numericmonth', type: 'magazine', fields: { author: 'Example Wildlife Trust', title: 'Counting Bats', container: 'Example Nature', pubMonth: '9', pubDay: '', pubYear: '2021', pages: '', url: '' } },
  { name: 'magazine-nodate', type: 'magazine', fields: { author: '', title: 'Ten Facts About Frogs', container: 'Pond Life', pubMonth: '', pubDay: '', pubYear: '', pages: '8', url: '' } },
  // newspaper
  { name: 'newspaper-full', type: 'newspaper', fields: { author: 'Okafor, Chidi', title: 'Town Votes on New Library', container: 'The Example Gazette', pubMonth: 'sept', pubDay: '3', pubYear: '2023', pages: 'A1', url: 'https://www.example.org/gazette/library' } },
  { name: 'newspaper-abbrmonth', type: 'newspaper', fields: { author: 'Lee, Sam', title: 'Rain Returns', container: 'Example Daily', pubMonth: 'Jun.', pubDay: '30', pubYear: '2020', pages: '', url: '' } },
  // journal
  { name: 'journal-full', type: 'journal', fields: { author: 'Chen, Wei', title: 'Tides and Small Harbors', container: 'Example Journal of Oceans', volume: '12', issue: '3', year: '2019', pages: '110-125', url: 'https://doi.org/10.0000/example.123' } },
  { name: 'journal-novolume', type: 'journal', fields: { author: 'Example Ocean Lab', title: 'Salt Marsh Notes', container: 'Coastal Letters', volume: '', issue: '2', year: '', pages: '', url: '' } },
  // website
  { name: 'website-full', type: 'website', fields: { author: 'Rivera, Maya', title: 'How Bridges Carry Weight', container: 'Example Engineering Library', publisher: 'Example University', pubMonth: 'March', pubDay: '4', pubYear: '2021', url: 'https://example.org/bridges', accessMonth: 'October', accessDay: '30', accessYear: '2026' } },
  { name: 'website-org', type: 'website', fields: { author: 'National Park Service', title: 'Visiting in Winter', container: 'Example Parks', publisher: '', pubMonth: '', pubDay: '', pubYear: '2018', url: 'https://www.example.org/winter', accessMonth: '1', accessDay: '5', accessYear: '2025' } },
  { name: 'website-noauthor', type: 'website', fields: { author: '', title: 'The Impact of Global Warming in North America', container: 'Example Climate Hub', publisher: '', pubMonth: '', pubDay: '', pubYear: '', url: 'https://www.example.org/climate', accessMonth: '', accessDay: '', accessYear: '' } },
  { name: 'website-bare', type: 'website', fields: { author: '', title: 'Untitled Page', container: '', publisher: '', url: 'https://www.example.org/page' } },
  // wikipedia
  { name: 'wikipedia-full', type: 'wikipedia', fields: { title: 'Lighthouse', updatedMonth: 'February', updatedDay: '2', updatedYear: '2024', url: 'https://en.wikipedia.org/wiki/Lighthouse', accessMonth: 'March', accessDay: '1', accessYear: '2024' } },
  { name: 'wikipedia-nodate', type: 'wikipedia', fields: { title: 'Tide pool', updatedMonth: '', updatedDay: '', updatedYear: '', url: 'https://en.wikipedia.org/wiki/Tide_pool', accessMonth: '', accessDay: '', accessYear: '' } },
  // encyclopedia
  { name: 'encyclopedia-full', type: 'encyclopedia', fields: { author: 'Lee, Sam', title: 'Volcano', container: 'Example Encyclopedia', edition: '15th', year: '2010', url: 'https://www.example.org/enc/volcano' } },
  { name: 'encyclopedia-noauthor', type: 'encyclopedia', fields: { author: '', title: 'Glacier', container: 'Example Encyclopedia', edition: '', year: '2012', url: '' } },
  // video
  { name: 'video-full', type: 'video', fields: { author: 'Example Science Channel', title: 'How Tides Work', container: 'YouTube', pubMonth: 'May', pubDay: '9', pubYear: '2020', url: 'https://www.example.org/watch?v=abc' } },
  { name: 'video-noauthor', type: 'video', fields: { author: '', title: 'Clouds in Motion', container: '', pubMonth: '', pubDay: '', pubYear: '2019', url: 'https://www.example.org/watch?v=def' } },
  // interview
  { name: 'interview-full', type: 'interview', fields: { author: 'Rivera, Maya', interviewer: 'Lee, Sam', pubMonth: 'April', pubDay: '12', pubYear: '2024' } },
  { name: 'interview-self', type: 'interview', fields: { author: 'Okafor, Chidi', interviewer: '', pubMonth: '11', pubDay: '2', pubYear: '2025' } },
  { name: 'interview-empty', type: 'interview', fields: { author: '', interviewer: '', pubMonth: '', pubDay: '', pubYear: '' } },
  // image
  { name: 'image-full', type: 'image', fields: { author: 'Park, Lena', title: 'Harbor at Dawn', institution: 'Example Museum of Art', city: 'Springfield', year: '1998', url: 'https://www.example.org/art/harbor' } },
  { name: 'image-sparse', type: 'image', fields: { author: '', title: 'Untitled Photograph', institution: '', city: '', year: '', url: '' } },
  // govdoc
  { name: 'govdoc-full', type: 'govdoc', fields: { author: 'Example State Department of Education', title: 'Annual Report on Reading', publisher: 'Example State Printing Office', city: 'Springfield', year: '2022', url: 'https://www.example.org/report' } },
  { name: 'govdoc-person', type: 'govdoc', fields: { author: 'Lopez, Ana', title: 'Water Rights Ruling', publisher: '', city: '', year: '', url: '' } },
];

export const STYLES = ['mla', 'apa', 'chicago'];

// E14 session 2: the three new types. Not in golden-old.json (they did not exist); format.test.mjs
// holds them to NEW_GOLDEN, whose podcast and speech lines are the spec's goldens. Titles are typed
// in sentence case, as APA wants them; MLA and Chicago title-case these three types.
export const NEW_FIXTURES = [
  { name: 'podcast-full', type: 'podcast', fields: { author: 'Rivera, Maya', title: 'The last lighthouse', container: 'Coastlines', season: '2', episode: '5', publisher: 'Harbor Audio', pubMonth: 'March', pubDay: '14', pubYear: '2022', url: 'https://www.example.org/coastlines/e5' } },
  { name: 'podcast-nohost', type: 'podcast', fields: { author: '', title: 'Tides at night', container: 'Coastlines', season: '', episode: '', publisher: '', pubMonth: '', pubDay: '', pubYear: '2021', url: 'https://www.example.org/coastlines/tides' } },
  { name: 'speech-full', type: 'speech', fields: { author: 'Park, Lena', title: 'Why maps matter', container: 'Annual Geography Fair', institution: 'Lincoln Middle School', city: 'Springfield', pubMonth: 'May', pubDay: '9', pubYear: '2023', url: '' } },
  { name: 'speech-recorded', type: 'speech', fields: { author: 'Chen, Wei', title: 'A city of bridges', container: 'Example Civic Lecture Series', institution: '', city: 'Rivertown', pubMonth: 'Oct.', pubDay: '', pubYear: '2019', url: 'https://www.example.org/lectures/bridges' } },
  { name: 'poem-book', type: 'poem', fields: { author: 'Okafor, Chidi', title: 'Salt on the window', container: 'Harbor Voices: New Poems', editors: 'Lopez, Ana', publisher: 'Example Press', city: 'Chicago', year: '2017', pages: '45', url: '' } },
  { name: 'poem-web', type: 'poem', fields: { author: 'Lee, Sam', title: 'What the river keeps', container: 'Example Poetry Library', editors: '', publisher: '', city: '', year: '2021', pages: '', url: 'https://www.example.org/poems/river' } },
];
