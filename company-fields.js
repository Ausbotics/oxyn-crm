const companyUpdate = {
  set: [
    { key: 'name', label: 'Name', max: 200 },
    { key: 'domain', label: 'Domain, e.g. acme.com', max: 253 },
    { key: 'website', label: 'Website', max: 200 },
    { key: 'industry', label: 'Industry', max: 200 },
    { key: 'size', label: 'Size, e.g. 11-50', max: 50 },
    { key: 'phone', label: 'Phone', max: 50 },
    { key: 'linkedin', label: 'LinkedIn URL', max: 200 },
    { key: 'city', label: 'City', max: 200 },
    { key: 'country', label: 'Country', max: 200 },
    { key: 'notes', label: 'Notes', max: 2000 },
  ],
  input: {
    name: 'comp1',
    domain: null,
    website: 'acme',
    industry: null,
    size: null,
    phone: null,
    linkedin: null,
    city: null,
    country: null,
    notes: null,
  },
};

const fields = Object.fromEntries(
  companyUpdate.set.map(({ key, label, max }) => [
    key,
    { label, max, value: companyUpdate.input[key] },
  ])
);

console.log(fields);
