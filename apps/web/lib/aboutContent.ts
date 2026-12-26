/**
 * Content and image configuration for the About page.
 *
 * To replace a photograph: copy the file into apps/web/public/images/ and set the path below
 * (for example founder: '/images/founder.jpg'). While a value is null a neutral placeholder is shown.
 * Nothing here is invented: only facts supplied by the founder appear on the page.
 */
export const aboutPhotos: {
  founder: string | null;
  poultry: string | null;
  paper: string | null;
  sheep: string | null;
  heritage: { src: string; caption: string }[];
} = {
  founder: null,
  poultry: null,
  paper: null,
  sheep: null,
  heritage: [], // add { src: '/images/family-1.jpg', caption: '…' } when verified photographs are available
};

export const company = {
  name: 'HR Group of Companies',
  founder: 'G. Hemanth Kumar Reddy',
  founderTitle: 'Founder – HR Group of Companies',
  established: 2021,
  philosophy: 'Driven by Vision. Built on Trust. Growing Through Excellence.',
  tagline: 'Building Businesses. Creating Opportunities. Growing Together.',
  heritageSite: 'https://www.reddivaripalli.com/',
};

export const story = [
  'HR Group of Companies was founded in 2021 by Mr. G. Hemanth Kumar Reddy with a vision of establishing a diversified business organization capable of operating across multiple industries.',
  'The entrepreneurial journey began with poultry operations and subsequently expanded into commercial paper distribution and livestock farming.',
  'HR Group believes that sustainable business development requires more than identifying commercial opportunities. It requires commitment, operational discipline, dependable partnerships, customer satisfaction and the ability to adapt to changing business environments.',
  'We believe in building businesses with a long-term perspective rather than focusing only on short-term opportunities. Today, HR Group continues to develop its existing business divisions while exploring opportunities for future expansion and diversification.',
];

export const founderProfile = {
  intro: [
    'Mr. G. Hemanth Kumar Reddy is the founder of HR Group of Companies. At 39 years of age, he represents a combination of professional IT experience, cybersecurity leadership, family heritage and entrepreneurial ambition.',
    'He has spent many years in the Information Technology industry, developing his professional career in software engineering, cybersecurity and technology leadership. His academic background is in Electronics and Communication Engineering.',
    'He brings this professional knowledge into his entrepreneurial activities, with a focus on building structured business operations, improving efficiency, managing risks and identifying opportunities for sustainable growth.',
  ],
  areas: [
    'Information Technology and software engineering',
    'Cybersecurity leadership',
    'Enterprise technology and infrastructure',
    'Information security and risk management',
    'Technology-driven operational management',
    'Strategic planning and decision-making',
    'Digital transformation and business development',
  ],
  advisory: 'He also has government advisory responsibilities.',
  journey: [
    'While building his professional career in the IT industry, Hemanth developed an entrepreneurial ambition to establish businesses beyond the conventional technology sector. In 2021, he began building HR Group of Companies.',
    'His objective was to create a diversified organization with independent business activities, dependable partnerships, customers and sustainable operating models. Rather than limiting the organization to one industry, he pursued opportunities across poultry, paper distribution and livestock farming.',
  ],
};

export const heritage = {
  heading: 'A Heritage of Values. A Vision for Generations.',
  paragraphs: [
    'Mr. G. Hemanth Kumar Reddy comes from a large family with roots in Reddivaripalli, Andhra Pradesh. His family heritage represents generations of family relationships, professional contributions, agriculture and community connections.',
    'The historical background of Reddivaripalli, formerly known as Kondareddigaripalli, provides a wider cultural context for the family\u2019s roots. The village\u2019s recorded history is associated with Sri G. Konda Reddy and its development through generations of community leadership.',
    'The values of family responsibility, integrity, hard work, education, agriculture and community participation form an important part of this heritage. Hemanth\u2019s ambition is to carry forward these values through modern business enterprises and create a legacy that future generations can continue developing.',
  ],
  lineage: [
    { relation: 'Grandfather', name: 'Late Sri G. Venkata Subba Reddy', note: null as string | null },
    { relation: 'Father', name: 'Late Sri G. Devendra Kumar Reddy', note: 'Chartered Accountant (CA)' },
    { relation: 'Founder', name: 'Mr. G. Hemanth Kumar Reddy', note: 'Founder – HR Group of Companies' },
  ],
};

export const timeline = [
  {
    key: 'poultry-2021', year: '2021', title: 'Beginning of HR Poultry',
    body: ['Our entrepreneurial journey began with poultry operations in 2021. The poultry business was developed with the objective of establishing structured poultry production and sales activities.'],
    points: ['Egg incubation', 'Egg hatching', 'Raising and growing broiler chickens', 'Broiler chicken sales', 'Poultry production and distribution activities', 'Business relationships with multiple poultry companies'],
  },
  {
    key: 'group-2021', year: '2021', title: 'Establishment of HR Group of Companies',
    body: ['In 2021, G. Hemanth Kumar Reddy established HR Group of Companies with the ambition of creating a diversified business organization. The company began its journey with poultry and subsequently expanded into other business sectors.'],
    points: [],
  },
  {
    key: 'paper-2022', year: '2022', title: 'HR Paper Distribution Business',
    body: [
      'In 2022, HR Group expanded into the commercial paper distribution industry. The business started with the distribution of A4 paper bundles across different sizes, specifications and quality grades.',
      'Our initial operations achieved reported distribution volumes of approximately 10,000 paper bundles per month. This is the initial reported volume, not a guaranteed current figure.',
    ],
    points: ['A4 paper distribution', 'Multiple paper sizes and specifications', 'Different paper quality categories', 'Raw material and supplier relationships', 'Customer-focused supply operations', 'Repeat customer relationships'],
  },
  {
    key: 'sheep-2022', year: 'Mid-2022', title: 'Establishment of HR Sheep Farms',
    body: ['In mid-2022, HR Group expanded into livestock farming through HR Sheep Farms. The model is a continuous cycle: breeding supports the development of young livestock, which grow into saleable animals while the breeding cycle continues.'],
    points: ['Maintaining multiple sheep breeds', 'Livestock breeding', 'Raising young sheep', 'Buying and selling livestock', 'Continuous breeding and livestock sales'],
  },
];

export const divisions = [
  {
    id: 'poultry', number: '01', name: 'HR Poultry', industry: 'Poultry Farming', established: '2021', photoKey: 'poultry' as const,
    summary: 'HR Poultry represents our entry into commercial poultry operations in 2021. We focus on maintaining dependable poultry operations and building business relationships within the poultry industry.',
    activities: ['Egg incubation', 'Egg hatching', 'Broiler chicken growing', 'Poultry sales', 'Production and distribution operations'],
    live: true,
  },
  {
    id: 'paper', number: '02', name: 'HR Paper Distribution', industry: 'Commercial Paper Distribution', established: '2022', photoKey: 'paper' as const,
    summary: 'HR Paper Distribution supplies commercial paper products across multiple sizes and quality categories. Distribution began with approximately 10,000 paper bundles per month, and we work with multiple companies and suppliers.',
    activities: ['A4 paper bundles', 'Multiple paper sizes', 'Multiple quality specifications', 'Supplier partnerships', 'Commercial paper distribution'],
    live: true,
  },
  {
    id: 'sheep', number: '03', name: 'HR Sheep Farms', industry: 'Livestock and Agriculture', established: 'Mid-2022', photoKey: 'sheep' as const,
    summary: 'HR Sheep Farms focuses on sheep breeding, rearing, livestock development and trading, built around continuous breeding and development cycles.',
    activities: ['Multiple sheep breeds', 'Sheep breeding', 'Young livestock development', 'Livestock rearing', 'Sheep buying and selling'],
    live: true,
  },
  {
    id: 'future', number: '04', name: 'Future Business Ventures', industry: 'Business Diversification', established: null as string | null, photoKey: null,
    summary: 'HR Group continues to explore new business opportunities with the objective of expanding into additional industries. Our long-term strategy is to establish independent business divisions supported by structured operations, strong partnerships and professional management.',
    activities: [],
    live: false,
  },
];

export const vision = 'To establish HR Group of Companies as a respected and diversified business organization with a strong presence across multiple industries. We envision building sustainable enterprises that deliver quality, create opportunities, develop long-term relationships and generate lasting value for customers, partners, employees and future generations.';

export const mission = [
  'Delivering quality products and dependable services.',
  'Establishing long-term customer and supplier relationships.',
  'Developing scalable and professionally managed businesses.',
  'Adopting technology to improve operational efficiency.',
  'Encouraging entrepreneurship and innovation.',
  'Creating employment and business opportunities.',
  'Expanding into new industries responsibly.',
  'Maintaining transparency, integrity and customer trust.',
];

export const values = [
  { key: 'trust', title: 'Trust', text: 'We believe strong business relationships are built on trust and transparency.' },
  { key: 'integrity', title: 'Integrity', text: 'We maintain honesty, accountability and responsibility in our business activities.' },
  { key: 'quality', title: 'Quality', text: 'We focus on delivering products and services that meet customer requirements.' },
  { key: 'commitment', title: 'Commitment', text: 'We approach business responsibilities with dedication and consistency.' },
  { key: 'innovation', title: 'Innovation', text: 'We continuously explore better ways to operate, improve and expand.' },
  { key: 'sustainability', title: 'Sustainability', text: 'We believe businesses should be built for long-term development and future generations.' },
] as const;

export const founderMessage = [
  'Every successful organization begins with a vision, but its growth depends on commitment, hard work and the trust of the people associated with it.',
  'My journey from the Information Technology industry into entrepreneurship has taught me the importance of discipline, continuous learning, strategic thinking and adaptability.',
  'With HR Group of Companies, my objective has always been to build sustainable businesses across different industries, create opportunities and establish strong relationships with our customers and partners.',
  'Our journey began in 2021, and every business milestone represents our determination to keep developing and improving.',
  'We believe in building something meaningful today that can continue creating value for tomorrow and for future generations.',
  'Thank you to our customers, partners, employees, suppliers and everyone who has supported our journey.',
];

export const closing = {
  heading: 'Building Today. Creating Tomorrow.',
  paragraphs: [
    'From poultry operations to paper distribution and livestock farming, our journey represents the determination to identify opportunities, build sustainable businesses and grow through commitment.',
    'We are continuously working towards expanding our operations, strengthening our partnerships and creating new business opportunities.',
    'Our vision remains clear: to build a diversified business organization that creates lasting value across industries and generations.',
  ],
};
