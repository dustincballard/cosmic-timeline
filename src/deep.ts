/** "Go deeper" content. Every claim here has a source in the same entry. */
export interface Deep { title: string; blocks: { h: string; p?: string; list?: string[] }[]; sure?: string; artistic: string; sources: [string, string][] }

const PLANCK: [string, string] = ['Planck Collaboration, 2018 results VI: cosmological parameters', 'https://arxiv.org/abs/1807.06209'];

export const DEEP: Record<string, Deep> = {
  planck: {
    title: 'The beginning',
    blocks: [
      { h: 'Is the singularity real?', p: 'In the 1960s, Stephen Hawking and Roger Penrose showed that general relativity, taken alone, leads to one. But that theory leaves out quantum physics, which should matter most when the universe is this dense. The infinity may only mark where the theory stops working.' },
      { h: 'Was there a before?', p: 'If inflation happened, a later theorem shows that it cannot stretch back forever on its own. It does not say what came first. Ideas include a beginning of time itself, an earlier shrinking universe, and an endless inflating space. None has been tested.' },
      { h: 'Was everything in one point?', p: 'Everything we can see today was packed into a tiny region. The whole universe may be far larger than the part we see, or infinite, and it may always have been.' },
    ],
    sure: 'We are not. No theory tested so far reaches this moment.',
    artistic: 'All of it. No one knows what this moment looked like, and there was no light to see it by. The foam is a picture of an idea.',
    sources: [
      ['Borde & Vilenkin 1996, singularities in inflationary cosmology', 'https://arxiv.org/abs/gr-qc/9612036'],
      ['Kragh 2017, cosmology and the origin of the universe', 'https://arxiv.org/abs/1706.00726'],
    ],
  },
  neutrinos: {
    title: 'The neutrino background',
    blocks: [
      { h: 'Older than the oldest light', p: 'These neutrinos have traveled freely since about one second after the Big Bang, long before light broke free. Theory predicts about 112 per cubic centimeter for each of the three types.' },
      { h: 'Have we seen them?', p: 'Not directly, because they carry too little energy. Their effect shows up indirectly, in the amounts of light elements and in the pattern of the oldest light.' },
    ],
    sure: 'Very sure. It follows from well-tested physics and fits what we see indirectly.',
    artistic: 'Neutrinos have no color and leave no trails. The streaks only show that nothing stops them.',
    sources: [['Scott 2024, the cosmic neutrino background', 'https://arxiv.org/abs/2402.16243'], ['Wong 2011, neutrino mass in cosmology', 'https://arxiv.org/abs/1111.1436']],
  },
  inflation: {
    title: 'Inflation',
    blocks: [
      { h: 'What it explains', p: 'Opposite sides of the sky have nearly the same temperature, though light has not had time to cross between them. Space is also very close to flat. A burst of rapid growth explains both, because everything we see came from one small patch.' },
      { h: 'How much growth', p: 'Models usually need 50 to 60 “e-folds”, which is about 70 to 90 doublings. Inflation may have gone on far longer.' },
      { h: 'How sure are we?', p: 'The pattern of ripples in the oldest light matches what simple models predict. But no one knows what drove inflation, and the gravitational waves it may have made have not been found. Some physicists prefer other explanations.' },
    ],
    artistic: 'The rippling surface stands for the fabric of space, with height showing density. The real differences were about one part in 100,000, far too small to see. The counter shows 86 doublings, equal to 60 e-folds.',
    sources: [['Particle Data Group 2026, inflation review', 'https://pdg.lbl.gov/2026/reviews/rpp2026-rev-inflation.pdf'], PLANCK],
  },
  hot: {
    title: 'The hot Big Bang',
    blocks: [
      { h: 'What people mean by “Big Bang”', p: 'The term is used in two ways: for time zero, and for this hot, dense state. The second one is well supported. The first is an extrapolation.' },
      { h: 'Which temperature?', p: 'No one knows how hot space was when inflation ended. The readout uses the standard hot history from 10⁻³² seconds, so treat its first values as an upper guess.' },
    ],
    sure: 'Very sure that space was once this hot and dense. How inflation ended, if it happened, is not known.',
    artistic: 'The gas texture and brightness are illustrative. Its blue-white color is computed: above about 20,000 kelvin, hotter glow barely changes color to the eye.',
    sources: [['Particle Data Group 2026, inflation review', 'https://pdg.lbl.gov/2026/reviews/rpp2026-rev-inflation.pdf']],
  },
  mass: {
    title: 'How particles gain mass',
    blocks: [
      { h: 'The Higgs field', p: 'It fills all of space. Above about 160 billion electronvolts of energy per particle, its average value was zero, and particles such as electrons, quarks and the W and Z had no mass from it. Below that, it settled to the value it has now.' },
      { h: 'One force becomes two', p: 'At the same time, a single electroweak force split into electromagnetism and the weak force, which drives some kinds of radioactivity.' },
      { h: 'How we know', p: 'The Large Hadron Collider found the Higgs boson in 2012. With its measured mass, calculations show the change was smooth, with no sudden jump, at 159.5 ± 1.5 GeV.' },
    ],
    sure: 'Quite sure. Colliders have reached these energies and found the particle that proves the field exists. We cannot see the moment itself.',
    artistic: 'The colors only tell streaks apart. The real change was gradual, and the particles still moved close to light speed after it, because space was so hot.',
    sources: [['D’Onofrio & Rummukainen 2015, the Standard Model cross-over', 'https://arxiv.org/abs/1508.07161']],
  },
  protons: {
    title: 'The first matter',
    blocks: [
      { h: 'Quarks lock together', p: 'Calculations put the change at 156.5 ± 1.5 MeV, near 1.8 trillion kelvin. Like the Higgs change, it was smooth. Particle colliders recreate this hot quark soup for an instant.' },
      { h: 'The leftover', p: 'Today there are about 1.6 billion particles of light for each proton or neutron. That ratio shows how small the surplus of matter was.' },
      { h: 'The puzzle', p: 'Known physics treats matter and antimatter almost, but not exactly, alike. The difference is far too small to explain the surplus. Something is missing.' },
    ],
    sure: 'Very sure about the quarks, which colliders can test. What tipped the balance toward matter is unknown.',
    artistic: 'Quarks have no visible color and particles have no hard surface. Many short-lived particles are left out. The share of surviving matter is hugely exaggerated: at the real ratio, you would see none.',
    sources: [
      ['HotQCD 2019, the crossover temperature', 'https://arxiv.org/abs/1812.08235'],
      ['Particle Data Group 2025, nucleosynthesis review', 'https://pdg.lbl.gov/2025/reviews/rpp2025-rev-bbang-nucleosynthesis.pdf'],
      ['Canetti et al. 2012, matter and antimatter in the universe', 'https://arxiv.org/abs/1204.4186'],
    ],
  },
  nuclei: {
    title: 'First nuclei',
    blocks: [
      { h: 'Why it had to wait', p: 'Fusion must first make deuterium, one proton and one neutron. Until space cooled below about a billion kelvin, light broke each one apart as soon as it formed.' },
      { h: 'Why a quarter helium', p: 'By then there was about one neutron for every seven protons. Nearly all the neutrons ended up in helium. Two neutrons and two protons from every sixteen particles makes a quarter. The scene uses that same mix.' },
      { h: 'How we know', p: 'The amounts of helium and deuterium measured in old gas match the prediction. Lithium does not: there is about a third as much as expected, which is still unexplained.' },
    ],
    sure: 'Very sure. The predicted amounts match what we measure, apart from lithium.',
    artistic: 'Sizes and speeds are not to scale. Real nuclei are far smaller compared with the space between them.',
    sources: [['Particle Data Group 2026, nucleosynthesis review', 'https://pdgweb.lbl.gov/2026/reviews/rpp2026-rev-bbang-nucleosynthesis.pdf'], ['Fields 2011, the primordial lithium problem', 'https://arxiv.org/abs/1203.3551']],
  },
  sound: {
    title: 'Sound in the early universe',
    blocks: [
      { h: 'Why space had sound', p: 'Light and gas were so tightly bound that they acted as one fluid. Squeeze it and it pushed back, so waves ran outward at roughly half the speed of light.' },
      { h: 'A ruler across the sky', p: 'When light broke free, the waves stopped. They left galaxies slightly more likely to sit about 480 million light-years apart, measured today. Surveys such as DESI use that distance as a ruler.' },
      { h: 'Matter takes over', p: 'Expansion weakens light faster than matter, because it also stretches each wave of light. The two were equal at redshift 3,400, about 51,000 years in.' },
    ],
    sure: 'Very sure. The marks left by these waves have been measured in the oldest light and in the positions of galaxies.',
    artistic: 'Only a few waves are drawn, with strong contrast. In reality countless faint ones overlapped.',
    sources: [PLANCK, ['Dark Energy Task Force 2006, on sound waves as a ruler', 'https://arxiv.org/abs/astro-ph/0609591']],
  },
  'first-light': {
    title: 'First light',
    blocks: [
      { h: 'Why it happened so late', p: 'Hydrogen holds its electron with 13.6 electronvolts of energy, which matches a temperature far above 3,000 kelvin. But light outnumbers matter by more than a billion to one, so the rare, most energetic light kept breaking atoms apart until space had cooled much further.' },
      { h: 'Why “recombination” is an odd name', p: 'Physicists call this event recombination, though electrons and nuclei had never been lastingly combined before.' },
      { h: 'How we know', p: 'The Planck satellite measured the light left over from this moment, the cosmic microwave background. Its patterns match a model with only six main numbers. That model puts first light at redshift 1,089.8, or about 372,000 years.' },
      { h: 'The patches', p: 'Sound waves had been running through the hot gas. When the light broke free they froze in place, which gives the patches a favorite size of about one degree on today’s sky, twice the width of the full Moon.' },
    ],
    sure: 'As sure as anything in cosmology. We have mapped this light across the whole sky.',
    artistic: 'The fog’s texture, the size of the particles and the speed of the rays are illustrative. The glow’s color is computed from its temperature, with exposure adjusted for a screen. The contrast view is a simulated sky generated from the Planck model, not a photograph of the real one. Hotter areas are drawn lighter.',
    sources: [PLANCK, ['CAMB, used to compute the pattern', 'https://camb.info']],
  },
  'dark-ages': {
    title: 'The dark ages',
    blocks: [
      { h: 'What was there', p: 'Neutral hydrogen and helium, dark matter, and the fading glow. Dark matter had a head start: it was not held up by the pressure of light, so it had already begun to clump when the gas was set free to follow.' },
      { h: 'The 21 cm signal', p: 'Neutral hydrogen can absorb or give off radio waves 21 cm long. Expansion has since stretched waves from this era to several meters or more, a range crowded with radio noise from our own galaxy and from people.' },
      { h: 'Has anyone detected it?', p: 'Not in a way that others have confirmed. In 2018 the EDGES team reported a signal that would mean stars were shining by 180 million years. In 2022 the SARAS 3 team looked for the same signal and did not find it.' },
    ],
    sure: 'The outline follows from well-tested physics, but no confirmed signal has come from this time yet.',
    artistic: 'Particle positions come from the measured matter spectrum and growth rate, using a standard approximation (Zel’dovich). Fine detail is smoothed and the growth of structure is doubled, so the threads show at this scale. The gas is assumed to follow the dark matter. The region is 3 million parsecs across at today’s scale, and expansion is factored out so structure stays in view. Brightness and color are false.',
    sources: [
      PLANCK,
      ['Bowman et al. 2018, the EDGES claim', 'https://doi.org/10.1038/nature25792'],
      ['Singh et al. 2022, the SARAS 3 non-detection', 'https://arxiv.org/abs/2112.06778'],
    ],
  },
  'first-stars': {
    title: 'First stars',
    blocks: [
      { h: 'When they formed', p: 'Models place the first stars at redshift 30 and below, from about 100 million years. They formed in small clumps of dark matter, roughly 100,000 to 10 million times the mass of the Sun.' },
      { h: 'What made them different', p: 'Gas of pure hydrogen and helium cools poorly. Warmer gas needs more mass to collapse, so many of these stars were probably far heavier than the Sun. Simulations also show the gas breaking up, so they likely formed in small groups with a wide range of masses.' },
      { h: 'Why they matter', p: 'Heavier stars burn out in a few million years. Their explosions spread the first oxygen, carbon and iron.' },
      { h: 'What we have seen', list: [
        'LAP1-B, at redshift 6.6, fits several predictions for first-generation stars. Its team calls it a candidate.',
        'MoM-z14, the most distant confirmed galaxy as of December 2026, is seen at 280 million years. Its light shows signs of nitrogen and carbon, which only earlier stars could have made.',
      ] },
    ],
    sure: 'Sure that they existed. When they formed and what they were like comes from computer models.',
    artistic: 'Each star lights when its clump passes a standard collapse threshold in the same matter field as the dark ages. That field’s doubled growth and coarse grid also set the exact timing, so treat the order as meaningful and the dates as approximate. Bubble sizes, star sizes and brightness are illustrative.',
    sources: [
      ['Klessen & Glover 2023, review of the first stars', 'https://arxiv.org/abs/2303.12500'],
      ['Visbal et al. 2025, LAP1-B', 'https://iopscience.iop.org/article/10.3847/2041-8213/ae122f'],
      ['Naidu et al. 2026, MoM-z14', 'https://arxiv.org/abs/2505.11263'],
    ],
  },
  galaxies: {
    title: 'First galaxies',
    blocks: [
      { h: 'Brighter than expected', p: 'The James Webb telescope finds more than 100 times as many bright galaxies this early as models made before its launch predicted. Early galaxies may have formed stars more efficiently, or in stronger bursts.' },
      { h: 'MoM-z14', p: 'Its light left at redshift 14.44. It is the most distant galaxy confirmed as of December 2026.' },
    ],
    sure: 'We see these galaxies directly. How they grew so bright so early is still debated.',
    artistic: 'These galaxies are invented. Their small size, blue light and clumpy shapes follow what Webb sees. No telescope can show one in this detail.',
    sources: [['Naidu et al. 2026, MoM-z14', 'https://arxiv.org/abs/2505.11263']],
  },
  reionization: {
    title: 'How space cleared',
    blocks: [
      { h: 'What changed', p: 'Atoms had formed at first light. Now ultraviolet light pulled their electrons off again. By this time the gas was so thin that light could still pass.' },
      { h: 'When it happened', p: 'The oldest light puts the midpoint near redshift 7.8, about 660 million years. Light from distant quasars shows patches of neutral gas until about 1.1 billion years.' },
      { h: 'What did it', p: 'Mostly young stars in small galaxies, as far as we can tell. Growing black holes probably supplied no more than a third of the light needed.' },
    ],
    sure: 'Sure that it happened and roughly when. The exact timing and sources are still being worked out.',
    artistic: 'Dense regions clear first, and the counter is the exact share of the drawn volume that is clear. The pattern is simplified and the haze is far easier to see than it was in reality.',
    sources: [PLANCK, ['Bosman et al. 2022, the end of reionization', 'https://par.nsf.gov/biblio/10342948'], ['Jiang et al. 2025, limits on black holes as the source', 'https://arxiv.org/abs/2502.03683']],
  },
  web: {
    title: 'The cosmic web',
    blocks: [
      { h: 'Where it came from', p: 'It grew from the same ripples seen in the oldest light. Dark matter does most of the pulling, and ordinary gas follows.' },
      { h: 'The peak of star birth', p: 'Star formation peaked about 3.5 billion years after the Big Bang. The rate was about nine times today’s. Half of all the stars that exist now had formed by redshift 1.3.' },
    ],
    sure: 'Very sure. Surveys have mapped the web and the rise and fall of star birth.',
    artistic: 'The matter is laid out from the measured spectrum of ripples and grown at the computed rate, in a region 160 million parsecs across at today’s scale. Colors show density.',
    sources: [['Madau & Dickinson 2014, cosmic star formation history', 'https://arxiv.org/abs/1403.0007'], PLANCK],
  },
  acceleration: {
    title: 'Dark energy',
    blocks: [
      { h: 'Reading the chart', p: 'Both lines start from the same early universe and use the same matter. One includes dark energy at the measured amount. They are computed from Planck 2018 values.' },
      { h: 'Two different dates', p: 'Expansion began to speed up at about 7.6 billion years. Dark energy became the largest share of energy later, at about 10.2 billion years.' },
      { h: 'Is it changing?', p: 'The simplest idea is a constant energy of empty space. Combined surveys favor a slowly changing one at 3.2 sigma. The usual bar for a discovery is 5.' },
    ],
    sure: 'Sure that the expansion is speeding up. What causes it is unknown.',
    artistic: 'The spreading of galaxies is exaggerated and sped up. Galaxies themselves do not stretch.',
    sources: [PLANCK, ['Popovic et al. 2025, Dark Energy Survey reanalysis', 'https://arxiv.org/abs/2511.07517']],
  },
  sun: {
    title: 'The Sun and Earth',
    blocks: [
      { h: 'How we know the age', p: 'The oldest solids in meteorites formed 4,567.3 million years ago, dated from the decay of uranium to lead.' },
      { h: 'Made of older stars', p: 'The cloud that formed the Sun already held oxygen, carbon and iron from earlier generations of stars.' },
      { h: 'Life', p: 'Layered rocks and chemical traces in Australia point to microbes about 3.5 billion years ago. Older claims exist but are debated.' },
    ],
    sure: 'Very sure about the age of the Sun and planets. The date of the earliest life is less certain.',
    artistic: 'Planets are drawn far too large and too close together. Earth’s continents are invented, since they have moved many times.',
    sources: [['Connelly et al. 2012, chronology of the solar disc', 'https://doi.org/10.1126/science.1226919'], ['Natural History Museum 2022, the oldest evidence of life', 'https://www.nhm.ac.uk/discover/news/2022/november/oldest-evidence-life-earth-could-help-discover-ancient-life-mars.html']],
  },
  today: {
    title: 'How we know the age',
    blocks: [
      { h: 'The number', p: 'Fitting the oldest light and galaxy maps together gives 13.787 ± 0.020 billion years. That assumes the standard model of cosmology is right.' },
      { h: 'A check', p: 'The oldest known stars have ages that agree, within their larger uncertainties.' },
    ],
    sure: 'Sure to within about 20 million years, if the standard model of cosmology holds.',
    artistic: 'No one has seen the Milky Way from outside. The bar and arms are based on maps made from within, and their details are uncertain.',
    sources: [PLANCK, ['ESA, guide to our galaxy', 'https://www.esa.int/Science_Exploration/Space_Science/Gaia/Guide_to_our_galaxy']],
  },
  unknowns: {
    title: 'Open questions',
    blocks: [
      { h: 'Two expansion rates', p: 'Nearby measurements give 73.50 ± 0.81 kilometers per second per megaparsec. The oldest light gives 67.24 ± 0.35. The gap is 7.1 sigma, so chance is a poor explanation. It could be an unnoticed error or new physics.' },
      { h: 'Dark matter', p: 'Its pull shows in galaxies, in bent light and in the oldest light. Searches for a particle have found nothing confirmed.' },
      { h: 'Dark energy', p: 'About 69% of the energy in the universe today, and its nature is unknown.' },
    ],
    artistic: 'Nothing here is drawn from data.',
    sources: [['H0 Distance Network 2026, local expansion rate', 'https://www.aanda.org/articles/aa/full_html/2026/04/aa57993-25/aa57993-25.html'], ['Popovic et al. 2025, Dark Energy Survey reanalysis', 'https://arxiv.org/abs/2511.07517'], PLANCK],
  },
};
