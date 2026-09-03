revoke execute on function public.is_couple_member(uuid) from anon;
revoke execute on function public.create_couple() from anon;
revoke execute on function public.create_couple_invitation(text) from anon;
revoke execute on function public.accept_couple_invitation(text) from anon;
revoke execute on function public.get_my_couple() from anon;
revoke execute on function public.get_couple_summary(uuid) from anon;