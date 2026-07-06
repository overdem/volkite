-- Volkite · Öğrencinin doldurduğu kağıt kayıt formunun taranmış görseli (R2 key)
-- Sonradan orijinal forma bakabilmek için saklanır. Private — yalnız personel erişir.

alter table students add column if not exists form_image_key text;
