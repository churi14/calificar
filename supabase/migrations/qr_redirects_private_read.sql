-- La tabla de QR se podía leer entera sin iniciar sesión. El redirect público usa la clave de servidor,
-- así que no necesita esa lectura. Cada usuario sigue pudiendo ver sus propios QR desde su panel.
drop policy if exists "qr_redirects_public_read" on public.qr_redirects;
drop policy if exists "qr_redirects_owner_read" on public.qr_redirects;
create policy "qr_redirects_owner_read" on public.qr_redirects
  for select using (auth.uid() = owner_id);
