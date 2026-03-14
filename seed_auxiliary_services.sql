-- Auxiliary Services Seed Data
-- Run this in your Supabase SQL Editor to populate Printing, Binding, and School Supplies.

INSERT INTO auxiliary_services (name, category, description, price, image_url)
VALUES 
-- Printing Services
('Black & White Print (Short)', 'Printing', 'Standard B&W printing on 8.5x11 paper.', 2.00, 'https://images.unsplash.com/photo-1589310210080-60f9518bf97e?q=80&w=300&auto=format&fit=crop'),
('Black & White Print (Long)', 'Printing', 'Standard B&W printing on 8.5x13 paper.', 3.00, 'https://images.unsplash.com/photo-1595113316349-9fa4ee24f884?q=80&w=300&auto=format&fit=crop'),
('Colored Print (Short)', 'Printing', 'Full-color printing on 8.5x11 paper.', 5.00, 'https://images.unsplash.com/photo-1562654501-a0ccc0af3fb1?q=80&w=300&auto=format&fit=crop'),
('Colored Print (Long)', 'Printing', 'Full-color printing on 8.5x13 paper.', 10.00, 'https://images.unsplash.com/photo-1562654501-a0ccc0af3fb1?q=80&w=300&auto=format&fit=crop'),

-- Binding Services
('Ring Binding (Small)', 'Binding', 'Small ring binding for documents up to 50 pages.', 25.00, 'https://images.unsplash.com/photo-1588666309990-d68f08e3d4a6?q=80&w=300&auto=format&fit=crop'),
('Ring Binding (Large)', 'Binding', 'Large ring binding for thick documents.', 50.00, 'https://images.unsplash.com/photo-1588666309990-d68f08e3d4a6?q=80&w=300&auto=format&fit=crop'),
('Soft Binding', 'Binding', 'Professional soft-cover binding for reports.', 100.00, 'https://images.unsplash.com/photo-1544947950-fa07a98d237f?q=80&w=300&auto=format&fit=crop'),
('Hard Binding (Thesis)', 'Binding', 'Premium hardbound binding with gold lettering.', 300.00, 'https://images.unsplash.com/photo-1512820790803-83ca734da794?q=80&w=300&auto=format&fit=crop'),

-- School Supplies
('Ballpen (Black)', 'School Supplies', 'Smooth-writing black gel ballpen.', 10.00, '/image/services/ballpen.png'),
('Yellow Paper (Pad)', 'School Supplies', 'Standard ruled yellow pad (80 leaves).', 45.00, '/image/services/yellow-pad.png'),
('Composition Notebook', 'School Supplies', 'Classic composition notebook for student notes.', 25.00, 'https://images.unsplash.com/photo-1531346878377-a5be20888e57?q=80&w=300&auto=format&fit=crop'),
('Correction Tape', 'School Supplies', 'Quality white correction tape (5mm).', 35.00, '/image/services/correction-tape.png'),
('Pencil (HB)', 'School Supplies', 'Standard HB wooden pencil.', 8.00, 'https://images.unsplash.com/photo-1523444335266-4c1931ae56b5?q=80&w=300&auto=format&fit=crop');
