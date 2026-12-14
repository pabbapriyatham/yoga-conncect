-- Place names and spellings checked against Karnataka government records:
-- https://stateexcise.karnataka.gov.in/uploads/media_to_upload1766151388.pdf
-- https://revenue.karnataka.gov.in/uploads/media_to_upload1712395448.pdf

CREATE TABLE IF NOT EXISTS public.karnataka_locations (
    name text PRIMARY KEY,
    aliases text[] NOT NULL DEFAULT '{}'
);

ALTER TABLE public.karnataka_locations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE public.karnataka_locations FROM anon, authenticated;

INSERT INTO public.karnataka_locations (name, aliases)
VALUES
    ('Anekal', '{}'),
    ('Badami', '{}'),
    ('Bagalkote', ARRAY['Bagalkot']),
    ('Ballari', ARRAY['Bellary']),
    ('Bangarpet', ARRAY['Bangarapet']),
    ('Belagavi', ARRAY['Belgaum']),
    ('Bengaluru', ARRAY['Bangalore']),
    ('Bhadravati', ARRAY['Bhadravathi']),
    ('Bidar', '{}'),
    ('Chamarajanagar', '{}'),
    ('Channapatna', ARRAY['Chennapatna']),
    ('Chikkaballapura', ARRAY['Chikkaballapur', 'Chikballapur']),
    ('Chikkamagaluru', ARRAY['Chikmagalur']),
    ('Chitradurga', '{}'),
    ('Dandeli', '{}'),
    ('Davanagere', ARRAY['Davangere']),
    ('Devanahalli', '{}'),
    ('Dharwad', '{}'),
    ('Doddaballapura', ARRAY['Doddaballapur']),
    ('Gadag', ARRAY['Gadag-Betageri']),
    ('Gangavati', '{}'),
    ('Gokak', '{}'),
    ('Hassan', '{}'),
    ('Haveri', '{}'),
    ('Honnavar', ARRAY['Honavar']),
    ('Hosakote', ARRAY['Hoskote']),
    ('Hosapete', ARRAY['Hospet']),
    ('Hubballi', ARRAY['Hubli']),
    ('Hunsur', '{}'),
    ('Kalaburagi', ARRAY['Gulbarga']),
    ('Kanakapura', '{}'),
    ('Karwar', '{}'),
    ('Kolar', '{}'),
    ('Koppal', '{}'),
    ('Kundapura', ARRAY['Kundapur']),
    ('Madikeri', '{}'),
    ('Malur', '{}'),
    ('Mandya', '{}'),
    ('Mangaluru', ARRAY['Mangalore']),
    ('Mysuru', ARRAY['Mysore']),
    ('Nanjangud', ARRAY['Nanjangudu']),
    ('Nelamangala', '{}'),
    ('Puttur', '{}'),
    ('Raichur', '{}'),
    ('Ramanagara', ARRAY['Ramanagar']),
    ('Shivamogga', ARRAY['Shimoga']),
    ('Srirangapatna', '{}'),
    ('Tumakuru', ARRAY['Tumkur']),
    ('Udupi', '{}'),
    ('Vijayapura', ARRAY['Bijapur']),
    ('Virajpet', ARRAY['Virajpete']),
    ('Yadgir', '{}')
ON CONFLICT (name) DO NOTHING;
