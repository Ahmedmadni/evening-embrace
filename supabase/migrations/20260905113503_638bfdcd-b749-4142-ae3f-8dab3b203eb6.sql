do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='public' loop
    execute format('revoke all on function %s from public, anon, authenticated', f.sig);
  end loop;
end $$;

do $$
declare f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and (p.proconfig is null or not exists (select 1 from unnest(p.proconfig) c where c like 'search_path=%')) loop
    execute format('alter function %s set search_path = public', f.sig);
  end loop;
end $$;

do $$
declare
  allowed text[] := array[
    'accept_couple_invitation','accept_friend_request','accept_remote_dare',
    'ack_remote_night_guidance_v2','block_friend','cancel_remote_dare_acceptance',
    'cancel_remote_night_invitation','cancel_remote_night_session_v2','cancel_remote_session',
    'complete_remote_session','confirm_remote_game_v2','create_couple','create_couple_invitation',
    'create_or_resume_remote_session','deal_remote_partner_card_candidates',
    'deal_remote_position_candidates','delete_remote_partner_card','delete_user_command_card',
    'end_remote_game_v2','enter_remote_runtime_shell_v2','finalize_remote_know_me_round',
    'finish_remote_dare','finish_remote_partner_card','finish_remote_position',
    'get_active_remote_session','get_couple_summary','get_my_couple','get_my_friendships',
    'get_my_open_remote_night_session_v2','get_my_remote_night_invitations',
    'get_my_user_command_cards','get_remote_game_lobby_v2','get_remote_game_runtime_v2',
    'get_remote_night_command_prep','get_remote_night_preparation_v2','get_remote_preferences_status',
    'lookup_player_by_public_id','pause_remote_position_timer','propose_remote_game_v2',
    'redraw_remote_dare','reject_friend_request','remote_board_move_v2','remote_board_roll_v2',
    'remote_commands_draw_v2','remote_commands_finish_v2','remote_dare_draw_v2',
    'remote_dare_finish_v2','remote_dare_redraw_v2','remote_know_me_advance_v2',
    'remote_know_me_start_round_v2','remote_know_me_submit_answer_v2','remote_know_me_submit_guess_v2',
    'remote_mixed_draw_v2','remote_mixed_finish_v2','remote_positions_deal_v2',
    'remote_positions_finish_card_v2','remote_positions_select_v2','remote_positions_start_execution_v2',
    'remote_truth_draw_v2','remote_truth_finish_v2','remove_friend','respond_remote_night_invitation',
    'save_remote_partner_card','save_user_command_card','select_remote_partner_card',
    'select_remote_position_card','send_friend_request','send_remote_night_invitation',
    'set_remote_night_command_selection','set_remote_night_commands_ready','set_remote_night_ready_v2',
    'start_locked_remote_game_v2','start_locked_remote_know_dare_v2','start_locked_remote_truth_v2',
    'start_remote_dare_round','start_remote_know_me_round','start_remote_partner_card_execution',
    'start_remote_partner_card_night','start_remote_position_execution','start_remote_position_night',
    'start_remote_position_timer','submit_remote_know_me_answer','submit_remote_know_me_guess',
    'submit_remote_night_preferences_v2','submit_remote_preferences','update_remote_session'
  ];
  f record;
begin
  for f in select p.oid::regprocedure as sig from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    where n.nspname='public' and p.proname = any(allowed) loop
    execute format('grant execute on function %s to authenticated', f.sig);
  end loop;
end $$;