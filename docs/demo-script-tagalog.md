# Simpleng demo script para sa PBS BISU

Gamitin itong gabay sa rehearsal at thesis defense. I-demo ang kasalukuyang gumaganang flow gamit ang test account at test order. Huwag mag-delete ng records o gumamit ng totoong bayad habang nagpe-present.

## Bago magsimula

1. Buksan ang project sa PowerShell at patakbuhin:

   ```powershell
   npm.cmd run build
   npm.cmd run start -- --port 3100
   ```

2. Buksan ang `http://localhost:3100`. Kailangan ng internet ang koneksyon sa Supabase at hosted images.
3. Ihanda ang admin/staff account at isang test customer account. Huwag ipakita ang password, `.env.local`, o private database backup.
4. Kung walang ligtas na test account o ayaw mong magdagdag ng test order, ipakita na lang ang kasalukuyang records. Huwag galawin ang totoong order para lang sa demo.

## Maikling pambungad

> “Ang PBS BISU ay web system para sa pagtingin at pamamahala ng mga produkto, pag-order, reservation, serbisyo, at records. Ang application ay tumatakbo sa localhost, at ang data nito ay nasa Supabase PostgreSQL. Ipapakita ko ang daloy mula customer hanggang database at kung paano ito namo-monitor ng admin.”

## Demo ng customer flow

1. **Mag-sign in bilang customer.**

   > “Bawat account ay nasa `users`. Ang role nito ay naka-link sa `user_roles`. Ang student profile, gaya ng student number at course, ay nasa hiwalay na `student_profiles` table.”

2. **Buksan ang Product & Services/Catalog.** Pumili ng item at idagdag sa cart kung available.

   > “Ang pangalan, presyo, kategorya, at stock ay galing sa `products`. Ang cart ay pagpili pa lang ng customer; hindi pa ito pinal na order.”

3. **Mag-checkout ng maliit na test order** kung may aprubadong test data.

   > “Sa checkout, server ang nagva-validate ng user, presyo, quantity, at stock. Kapag pumasa, sabay na itinatala ang order, mga item nito, pagbabago ng stock, at inventory log. Kapag pumalya ang validation, hindi dapat ma-save ang kalahating transaksyon.”

4. **Ipakita ang My Orders/receipt** at pagkatapos ay buksan ang admin Orders page.

   > “Ang `orders` ang pangunahing record ng transaksyon. Ang bawat biniling produkto ay nasa `orders_details`, kaya puwedeng magkaroon ng maraming item sa isang order. Ang receipt ay nagpapakita ng transaction details at naka-save na impormasyon para manatiling tama ang lumang resibo kahit magbago ang catalog.”

5. **Ipakita ang Inventory** at hanapin ang produkto.

   > “Ang `products.stock_quantity` ang kasalukuyang stock. Ang `inventory_log` ang kasaysayan ng dagdag o bawas at kaugnay na order kapag mayroon. Hindi dapat mano-manong baguhin ang lumang order para itama ang kasalukuyang stock.”

## Ibang flow na puwedeng ipakita

- **Reservation:** ipakita ang reservation form o kasalukuyang reservation; ipakita sa admin reservations ang status. Ipaliwanag na hiwalay ito sa ordinaryong checkout at may sariling `reservations` record.
- **Service inquiry:** piliin ang auxiliary service at ipakita ang inquiry sa admin. Ipaliwanag na serbisyo/inquiry ay hindi product order.
- **Announcement:** admin/staff ang gumagawa at naglalathala ng announcement. Ipakita ang announcement sa customer view kung mayroon nang ligtas na halimbawa.
- **Customers:** ipakita ang role, status, at kaugnay na profile. Student course ay nasa `student_profiles.course_id`; faculty department ay nasa `faculty_profiles.department_id`.

## Paano ipaliwanag ang database

> “Ang database ay hinati ayon sa uri ng impormasyon. Ang `users` ay account; ang `student_profiles` at `faculty_profiles` ay dagdag na detalye. Ang `products` ay catalog at stock. Ang `orders` ay header ng transaksyon, at ang `orders_details` ay mga item. Ang foreign key ang nag-uugnay sa mga record at tumutulong pigilan ang maling reference.”

Sa Supabase Table Editor, puwedeng ipakita ang mga table na ito nang hindi nag-e-edit:

| Table | Simpleng paliwanag |
|---|---|
| `users` | Pangunahing account at role reference |
| `user_roles` | Listahan ng mga uri ng account |
| `student_profiles` / `faculty_profiles` | Impormasyon ng student o faculty na konektado sa user |
| `courses` / `departments` | Mga pagpipiliang course para sa student at department para sa faculty |
| `products` | Product details at kasalukuyang stock |
| `orders` | Isang buong checkout/transaksyon |
| `orders_details` | Bawat product at quantity sa order |
| `inventory_log` | Kasaysayan ng paggalaw ng stock |
| `reservations` | Mga kahilingan para magpa-reserve |
| `announcements` | Mga anunsyo at kaugnay na produkto/serbisyo |
| `auxiliary_services` / `service_inquiries` | Mga serbisyong puwedeng tanungin at mga inquiry |

## Mga tanong na maaaring itanong

**Bakit magkahiwalay ang `orders` at `orders_details`?**

> “Dahil ang isang order ay puwedeng magkaroon ng maraming produkto. Isang row ang order header; tig-isang row naman sa details ang bawat item.”

**Paano konektado ang tables?**

> “Gumagamit ang database ng primary key bilang natatanging ID at foreign key para tukuyin ang kaugnay na row. Halimbawa, `orders_details.order_id` ay tumutukoy sa order na kinabibilangan nito.”

**Bakit may `NULL` sa `year_level_id`?**

> “May column at foreign key ito para sa year level, pero hindi pa kinokolekta o sine-save ng kasalukuyang signup flow ang year level. Kaya hindi ko ito ipapakitang aktibong feature; nananatili itong walang laman.”

**Totoo bang online payment ang GCash?**

> “May payment option ang system, pero wala pang configured payment provider at verified webhook sa kasalukuyang setup. Hindi ko ituturing na kumpirmadong bayad ang pagpili lang ng GCash.”

**Lahat ba ng posibleng test ay nagawa na?**

> “May automated at local checks para sa mga pangunahing database at security behavior. Hindi pa kasama rito ang totoong payment, aktuwal na email delivery, at multi-user load test. Kaya nililinaw ko kung alin ang na-verify at alin ang limitasyon.”

## Pangwakas

> “Ipinakita ko ang pangunahing daloy: account, catalog, checkout, order details, stock movement, at admin monitoring. Pinag-uugnay ng keys ang mga record, at server-side validation ang nagche-check ng mahahalagang kondisyon bago i-save ang transaksyon.”
