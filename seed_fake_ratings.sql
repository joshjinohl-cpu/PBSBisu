DO $$ 
DECLARE 
    v_user_id bigint;
BEGIN
    -- Kunin ang pinaka-unang user na available sa database mo para maging "author" ng mga reviews na ito
    SELECT user_id INTO v_user_id FROM users LIMIT 1;
    
    IF v_user_id IS NOT NULL THEN
        INSERT INTO ratings (user_id, stars, comment) VALUES 
        (v_user_id, 5, 'Super fresh fish and the delivery was blazing fast! Highly recommend PBS.'),
        (v_user_id, 4, 'Very good experience overall. Ordered school supplies and they arrived on time.'),
        (v_user_id, 5, 'Great quality produce. The bangus was excellent and reasonably priced.'),
        (v_user_id, 5, 'Love the new tracking feature! Makes it so much easier to know when my order is ready.'),
        (v_user_id, 4, 'Customer service is very responsive. Thank you for the assistance!'),
        (v_user_id, 5, 'Absolutely perfect service. 10/10 will order again next week.'),
        (v_user_id, 5, 'So convenient for students and faculty. Keep up the good work PBS!');
    END IF;
END $$;
