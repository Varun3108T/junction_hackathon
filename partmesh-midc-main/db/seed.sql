-- Seed Data for Nagpur Industrial Clusters (MIDC Hingna, Butibori MIDC, MIHAN SEZ)
-- Note: Coordinates use ST_SetSRID(ST_MakePoint(longitude, latitude), 4326)::geography

INSERT INTO factories (id, company_name, zone_name, contact_email, contact_phone, location)
VALUES
    (
        '11111111-1111-1111-1111-111111111101',
        'Vidarbha Precision Gears Pvt Ltd',
        'MIDC Hingna',
        'maintenance@vidarbhagears.in',
        '+91-9822011101',
        ST_SetSRID(ST_MakePoint(78.9964, 21.1146), 4326)::geography
    ),
    (
        '11111111-1111-1111-1111-111111111102',
        'Nagpur Auto Stampings & Forgings',
        'MIDC Hingna',
        'stores@nagpurstampings.in',
        '+91-9822011102',
        ST_SetSRID(ST_MakePoint(79.0048, 21.1189), 4326)::geography
    ),
    (
        '11111111-1111-1111-1111-111111111103',
        'Orange City Hydraulics & Valves',
        'MIHAN',
        'ops@orangecityhydraulics.in',
        '+91-9822011103',
        ST_SetSRID(ST_MakePoint(79.0412, 21.0598), 4326)::geography
    ),
    (
        '11111111-1111-1111-1111-111111111104',
        'Butibori Agro & Polymer Extrusions',
        'Butibori MIDC',
        'plant.eng@butiboripolymers.in',
        '+91-9822011104',
        ST_SetSRID(ST_MakePoint(79.0021, 20.9214), 4326)::geography
    )
ON CONFLICT (id) DO NOTHING;

INSERT INTO inventory_items (
    factory_id, raw_part_name, normalized_name, normalized_category,
    manufacturer, part_number, quantity_available, unit_price_inr, source_type
)
VALUES
    (
        '11111111-1111-1111-1111-111111111101',
        'brg 6205 zz SKF make (6 pcs)',
        'Bearing 6205-ZZ SKF',
        'Bearing',
        'SKF',
        '6205-ZZ',
        6,
        340.00,
        'PAPER_OCR'
    ),
    (
        '11111111-1111-1111-1111-111111111102',
        'SKF Deep Groove Ball Bearing 6205-2RS',
        'Bearing 6205-2RS SKF',
        'Bearing',
        'SKF',
        '6205-2RS',
        4,
        385.00,
        'EXCEL'
    ),
    (
        '11111111-1111-1111-1111-111111111102',
        'Omron E2E-X5ME1 Inductive Proximity Sensor 24VDC',
        'Sensor E2E-X5ME1 Omron',
        'Sensor',
        'Omron',
        'E2E-X5ME1',
        3,
        1450.00,
        'EXCEL'
    ),
    (
        '11111111-1111-1111-1111-111111111103',
        'Festo 5/2 Solenoid Valve VUVG-L14-M52-AT-G18',
        'Valve VUVG-L14-M52-AT-G18 Festo',
        'Valve',
        'Festo',
        'VUVG-L14-M52-AT-G18',
        2,
        4200.00,
        'MANUAL'
    ),
    (
        '11111111-1111-1111-1111-111111111104',
        'Fenner V-Belt B-52 Classical Industrial',
        'Belt B-52 Fenner',
        'Belt',
        'Fenner',
        'B-52',
        10,
        290.00,
        'PAPER_OCR'
    );
