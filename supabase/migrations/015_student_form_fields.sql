-- Volkite · Öğrenci kayıt formu ek alanları (volkite-form.jpg → students)
-- Basılı formda olup DB'de bulunmayan alanlar. Hepsi opsiyonel; AI (form
-- fotoğrafı OCR) veya hoca elle doldurur.

alter table students add column if not exists national_id          text;   -- TC Kimlik No / passport
alter table students add column if not exists address              text;   -- Adres
alter table students add column if not exists occupation           text;   -- Meslek
alter table students add column if not exists can_swim             boolean;-- Yüzme biliyor mu?
alter table students add column if not exists height_cm            numeric;-- Boy (cm)
alter table students add column if not exists prior_kite_experience text;  -- Daha önce kiteboard eğitimi (nerede)
alter table students add column if not exists other_sports         text;   -- İlgilendiği diğer sporlar

-- Acil durum iletişimi: mevcut emergency_contact = ad soyad; telefon + yakınlık ayrı
alter table students add column if not exists emergency_phone      text;   -- Acil durum telefonu
alter table students add column if not exists emergency_relation   text;   -- Yakınlığı (kuzen, anne, vb.)
