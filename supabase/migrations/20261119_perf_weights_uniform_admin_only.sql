-- 19/11/2569 HR: ทุกระดับใช้สัดส่วนเดียวกัน A50/B30/C20 · ถ้าจะปรับ ค่อยแก้หลังประเมินเสร็จ และแก้ได้เฉพาะ admin
update perf_cycles set config = jsonb_set(config, '{weights}',
  '{"ops":{"A":50,"B":30,"C":20},"office":{"A":50,"B":30,"C":20},"supervisor":{"A":50,"B":30,"C":20},"manager":{"A":50,"B":30,"C":20}}'::jsonb)
 where id = '2569';

-- SECURITY INVOKER (ถ้าเป็น DEFINER current_user = postgres เสมอ → กันไม่ได้) · ทดสอบแล้ว: hr@ บล็อก, admin@ ผ่าน, hr แก้ค่าอื่นได้
create or replace function perf_cycles_weights_guard() returns trigger
language plpgsql security invoker set search_path = public as $$
begin
  if (new.config->'weights') is distinct from (old.config->'weights')
     and coalesce(app_role(), '') <> 'admin'
     and coalesce(auth.role(), '') <> 'service_role'
     and current_user not in ('postgres', 'supabase_admin') then
    raise exception 'สัดส่วนคะแนน (น้ำหนัก A/B/C) แก้ได้เฉพาะผู้ดูแลระบบ (admin)';
  end if;
  return new;
end $$;
drop trigger if exists perf_cycles_weights_guard on perf_cycles;
create trigger perf_cycles_weights_guard before update on perf_cycles for each row execute function perf_cycles_weights_guard();
