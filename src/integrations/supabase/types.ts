export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.17"
  }
  public: {
    Tables: {
      app_content: {
        Row: {
          body_ar: string | null
          body_en: string | null
          created_at: string
          created_by: string | null
          enabled: boolean
          game_id: string
          id: string
          image_url: string | null
          intensity: number
          kind: string
          metadata: Json
          sort_order: number
          storage_path: string | null
          title_ar: string | null
          title_en: string | null
          updated_at: string
        }
        Insert: {
          body_ar?: string | null
          body_en?: string | null
          created_at?: string
          created_by?: string | null
          enabled?: boolean
          game_id?: string
          id?: string
          image_url?: string | null
          intensity?: number
          kind: string
          metadata?: Json
          sort_order?: number
          storage_path?: string | null
          title_ar?: string | null
          title_en?: string | null
          updated_at?: string
        }
        Update: {
          body_ar?: string | null
          body_en?: string | null
          created_at?: string
          created_by?: string | null
          enabled?: boolean
          game_id?: string
          id?: string
          image_url?: string | null
          intensity?: number
          kind?: string
          metadata?: Json
          sort_order?: number
          storage_path?: string | null
          title_ar?: string | null
          title_en?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      app_content_audit: {
        Row: {
          action: string
          changed_at: string
          changed_by: string | null
          content_id: string | null
          current_row: Json | null
          id: number
          previous_row: Json | null
        }
        Insert: {
          action: string
          changed_at?: string
          changed_by?: string | null
          content_id?: string | null
          current_row?: Json | null
          id?: never
          previous_row?: Json | null
        }
        Update: {
          action?: string
          changed_at?: string
          changed_by?: string | null
          content_id?: string | null
          current_row?: Json | null
          id?: never
          previous_row?: Json | null
        }
        Relationships: []
      }
      couple_invitations: {
        Row: {
          accepted_at: string | null
          couple_id: string
          created_at: string
          expires_at: string
          id: string
          invite_code: string
          invitee_email: string | null
          inviter_id: string
          status: string
        }
        Insert: {
          accepted_at?: string | null
          couple_id: string
          created_at?: string
          expires_at?: string
          id?: string
          invite_code?: string
          invitee_email?: string | null
          inviter_id: string
          status?: string
        }
        Update: {
          accepted_at?: string | null
          couple_id?: string
          created_at?: string
          expires_at?: string
          id?: string
          invite_code?: string
          invitee_email?: string | null
          inviter_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "couple_invitations_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
        ]
      }
      couple_members: {
        Row: {
          couple_id: string
          joined_at: string
          player_slot: string
          user_id: string
        }
        Insert: {
          couple_id: string
          joined_at?: string
          player_slot: string
          user_id: string
        }
        Update: {
          couple_id?: string
          joined_at?: string
          player_slot?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "couple_members_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
        ]
      }
      couples: {
        Row: {
          created_at: string
          created_by: string
          id: string
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          created_by: string
          id?: string
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string
          id?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      friendships: {
        Row: {
          accepted_at: string | null
          addressee_id: string
          blocked_by: string | null
          created_at: string
          id: string
          requester_id: string
          status: string
          updated_at: string
        }
        Insert: {
          accepted_at?: string | null
          addressee_id: string
          blocked_by?: string | null
          created_at?: string
          id?: string
          requester_id: string
          status?: string
          updated_at?: string
        }
        Update: {
          accepted_at?: string | null
          addressee_id?: string
          blocked_by?: string | null
          created_at?: string
          id?: string
          requester_id?: string
          status?: string
          updated_at?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          display_name: string | null
          email: string | null
          id: string
          public_id: string
          updated_at: string
        }
        Insert: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          email?: string | null
          id: string
          public_id?: string
          updated_at?: string
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          display_name?: string | null
          email?: string | null
          id?: string
          public_id?: string
          updated_at?: string
        }
        Relationships: []
      }
      remote_chain_reaction_pool_v2: {
        Row: {
          created_at: string
          modules: Json
          session_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          modules: Json
          session_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          modules?: Json
          session_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "remote_chain_reaction_pool_v2_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "remote_night_sessions_v2"
            referencedColumns: ["id"]
          },
        ]
      }
      remote_double_or_nothing_rewards_v2: {
        Row: {
          created_at: string
          position_ids: Json
          session_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          position_ids: Json
          session_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          position_ids?: Json
          session_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "remote_double_or_nothing_rewards_v2_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "remote_night_sessions_v2"
            referencedColumns: ["id"]
          },
        ]
      }
      remote_game_sessions: {
        Row: {
          completed_at: string | null
          couple_id: string
          created_at: string
          created_by: string
          current_game: string | null
          current_player_slot: string | null
          id: string
          phase: string | null
          revision: number
          state: Json
          status: string
          updated_at: string
        }
        Insert: {
          completed_at?: string | null
          couple_id: string
          created_at?: string
          created_by: string
          current_game?: string | null
          current_player_slot?: string | null
          id?: string
          phase?: string | null
          revision?: number
          state?: Json
          status?: string
          updated_at?: string
        }
        Update: {
          completed_at?: string | null
          couple_id?: string
          created_at?: string
          created_by?: string
          current_game?: string | null
          current_player_slot?: string | null
          id?: string
          phase?: string | null
          revision?: number
          state?: Json
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "remote_game_sessions_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
        ]
      }
      remote_intimacy_sync_pools_v2: {
        Row: {
          created_at: string
          items: Json
          session_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          items: Json
          session_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          items?: Json
          session_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "remote_intimacy_sync_pools_v2_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "remote_night_sessions_v2"
            referencedColumns: ["id"]
          },
        ]
      }
      remote_midnight_heist_secrets_v2: {
        Row: {
          answer: string
          clue_ar: string
          clue_en: string
          created_at: string
          first_guide_slot: string
          options: Json
          puzzle_id: string
          session_id: string
          stage: number
          updated_at: string
        }
        Insert: {
          answer: string
          clue_ar: string
          clue_en: string
          created_at?: string
          first_guide_slot: string
          options: Json
          puzzle_id: string
          session_id: string
          stage: number
          updated_at?: string
        }
        Update: {
          answer?: string
          clue_ar?: string
          clue_en?: string
          created_at?: string
          first_guide_slot?: string
          options?: Json
          puzzle_id?: string
          session_id?: string
          stage?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "remote_midnight_heist_secrets_v2_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "remote_night_sessions_v2"
            referencedColumns: ["id"]
          },
        ]
      }
      remote_midnight_memory_board_v2: {
        Row: {
          board: Json
          created_at: string
          session_id: string
          updated_at: string
        }
        Insert: {
          board: Json
          created_at?: string
          session_id: string
          updated_at?: string
        }
        Update: {
          board?: Json
          created_at?: string
          session_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "remote_midnight_memory_board_v2_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "remote_night_sessions_v2"
            referencedColumns: ["id"]
          },
        ]
      }
      remote_night_command_prep: {
        Row: {
          player_slot: string
          ready: boolean
          session_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          player_slot: string
          ready?: boolean
          session_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          player_slot?: string
          ready?: boolean
          session_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "remote_night_command_prep_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "remote_night_sessions_v2"
            referencedColumns: ["id"]
          },
        ]
      }
      remote_night_command_snapshots: {
        Row: {
          created_at: string
          id: string
          intensity: string
          owner_slot: string
          owner_user_id: string
          selection_order: number
          session_id: string
          source_card_id: string | null
          text_snapshot: string
        }
        Insert: {
          created_at?: string
          id?: string
          intensity: string
          owner_slot: string
          owner_user_id: string
          selection_order: number
          session_id: string
          source_card_id?: string | null
          text_snapshot: string
        }
        Update: {
          created_at?: string
          id?: string
          intensity?: string
          owner_slot?: string
          owner_user_id?: string
          selection_order?: number
          session_id?: string
          source_card_id?: string | null
          text_snapshot?: string
        }
        Relationships: [
          {
            foreignKeyName: "remote_night_command_snapshots_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "remote_night_sessions_v2"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "remote_night_command_snapshots_source_card_id_fkey"
            columns: ["source_card_id"]
            isOneToOne: false
            referencedRelation: "user_command_cards"
            referencedColumns: ["id"]
          },
        ]
      }
      remote_night_game_lobby_v2: {
        Row: {
          locked_game: string | null
          player1_confirmed: boolean
          player2_confirmed: boolean
          proposal_version: number
          proposed_by: string | null
          proposed_game: string | null
          session_id: string
          updated_at: string
        }
        Insert: {
          locked_game?: string | null
          player1_confirmed?: boolean
          player2_confirmed?: boolean
          proposal_version?: number
          proposed_by?: string | null
          proposed_game?: string | null
          session_id: string
          updated_at?: string
        }
        Update: {
          locked_game?: string | null
          player1_confirmed?: boolean
          player2_confirmed?: boolean
          proposal_version?: number
          proposed_by?: string | null
          proposed_game?: string | null
          session_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "remote_night_game_lobby_v2_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "remote_night_sessions_v2"
            referencedColumns: ["id"]
          },
        ]
      }
      remote_night_game_runtime_v2: {
        Row: {
          completed_at: string | null
          current_turn: string | null
          game_id: string
          revision: number
          session_id: string
          started_at: string
          state: Json
          status: string
          updated_at: string
        }
        Insert: {
          completed_at?: string | null
          current_turn?: string | null
          game_id: string
          revision?: number
          session_id: string
          started_at?: string
          state?: Json
          status?: string
          updated_at?: string
        }
        Update: {
          completed_at?: string | null
          current_turn?: string | null
          game_id?: string
          revision?: number
          session_id?: string
          started_at?: string
          state?: Json
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "remote_night_game_runtime_v2_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "remote_night_sessions_v2"
            referencedColumns: ["id"]
          },
        ]
      }
      remote_night_game_secret_choices_v2: {
        Row: {
          choice_key: string
          created_at: string
          game_id: string
          locked_at: string
          owner_slot: string
          owner_user_id: string
          payload: Json
          revealed_at: string | null
          session_id: string
          updated_at: string
        }
        Insert: {
          choice_key: string
          created_at?: string
          game_id: string
          locked_at?: string
          owner_slot: string
          owner_user_id: string
          payload: Json
          revealed_at?: string | null
          session_id: string
          updated_at?: string
        }
        Update: {
          choice_key?: string
          created_at?: string
          game_id?: string
          locked_at?: string
          owner_slot?: string
          owner_user_id?: string
          payload?: Json
          revealed_at?: string | null
          session_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "remote_night_game_secret_choices_v2_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "remote_night_sessions_v2"
            referencedColumns: ["id"]
          },
        ]
      }
      remote_night_invitations: {
        Row: {
          created_at: string
          expires_at: string
          friendship_id: string
          id: string
          invitee_id: string
          inviter_id: string
          responded_at: string | null
          status: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          expires_at?: string
          friendship_id: string
          id?: string
          invitee_id: string
          inviter_id: string
          responded_at?: string | null
          status?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          expires_at?: string
          friendship_id?: string
          id?: string
          invitee_id?: string
          inviter_id?: string
          responded_at?: string | null
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "remote_night_invitations_friendship_id_fkey"
            columns: ["friendship_id"]
            isOneToOne: false
            referencedRelation: "friendships"
            referencedColumns: ["id"]
          },
        ]
      }
      remote_night_preference_submissions_v2: {
        Row: {
          answers: Json
          game_level: string
          player_slot: string
          session_id: string
          submitted_at: string
          updated_at: string
          user_id: string
        }
        Insert: {
          answers: Json
          game_level: string
          player_slot: string
          session_id: string
          submitted_at?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          answers?: Json
          game_level?: string
          player_slot?: string
          session_id?: string
          submitted_at?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "remote_night_preference_submissions_v2_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "remote_night_sessions_v2"
            referencedColumns: ["id"]
          },
        ]
      }
      remote_night_private_game_data_v2: {
        Row: {
          created_at: string
          id: string
          owner_slot: string
          owner_user_id: string
          payload: Json
          revealed: boolean
          round_id: string
          session_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          id?: string
          owner_slot: string
          owner_user_id: string
          payload: Json
          revealed?: boolean
          round_id: string
          session_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          owner_slot?: string
          owner_user_id?: string
          payload?: Json
          revealed?: boolean
          round_id?: string
          session_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "remote_night_private_game_data_v2_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "remote_night_sessions_v2"
            referencedColumns: ["id"]
          },
        ]
      }
      remote_night_readiness_v2: {
        Row: {
          guidance_acknowledged: boolean
          player_slot: string
          ready: boolean
          session_id: string
          updated_at: string
          user_id: string
        }
        Insert: {
          guidance_acknowledged?: boolean
          player_slot: string
          ready?: boolean
          session_id: string
          updated_at?: string
          user_id: string
        }
        Update: {
          guidance_acknowledged?: boolean
          player_slot?: string
          ready?: boolean
          session_id?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "remote_night_readiness_v2_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "remote_night_sessions_v2"
            referencedColumns: ["id"]
          },
        ]
      }
      remote_night_sessions_v2: {
        Row: {
          completed_at: string | null
          created_at: string
          created_by: string
          current_game: string | null
          friendship_id: string
          id: string
          invitation_id: string
          phase: string | null
          player1_id: string
          player2_id: string
          revision: number
          started_at: string | null
          state: Json
          status: string
          updated_at: string
        }
        Insert: {
          completed_at?: string | null
          created_at?: string
          created_by: string
          current_game?: string | null
          friendship_id: string
          id?: string
          invitation_id: string
          phase?: string | null
          player1_id: string
          player2_id: string
          revision?: number
          started_at?: string | null
          state?: Json
          status?: string
          updated_at?: string
        }
        Update: {
          completed_at?: string | null
          created_at?: string
          created_by?: string
          current_game?: string | null
          friendship_id?: string
          id?: string
          invitation_id?: string
          phase?: string | null
          player1_id?: string
          player2_id?: string
          revision?: number
          started_at?: string | null
          state?: Json
          status?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "remote_night_sessions_v2_friendship_id_fkey"
            columns: ["friendship_id"]
            isOneToOne: false
            referencedRelation: "friendships"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "remote_night_sessions_v2_invitation_id_fkey"
            columns: ["invitation_id"]
            isOneToOne: true
            referencedRelation: "remote_night_invitations"
            referencedColumns: ["id"]
          },
        ]
      }
      remote_partner_card_deck_state: {
        Row: {
          couple_id: string
          cycle: number
          last_selected_id: string | null
          selected_ids: string[]
          updated_at: string
        }
        Insert: {
          couple_id: string
          cycle?: number
          last_selected_id?: string | null
          selected_ids?: string[]
          updated_at?: string
        }
        Update: {
          couple_id?: string
          cycle?: number
          last_selected_id?: string | null
          selected_ids?: string[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "remote_partner_card_deck_state_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: true
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
        ]
      }
      remote_partner_card_history: {
        Row: {
          card_id: string
          completed_at: string
          couple_id: string
          execution_index: number
          favorite: boolean
          id: string
          night_id: string
          outcome: string
          recorded_by: string
          repeat: boolean
          session_id: string
        }
        Insert: {
          card_id: string
          completed_at?: string
          couple_id: string
          execution_index: number
          favorite?: boolean
          id?: string
          night_id: string
          outcome: string
          recorded_by: string
          repeat?: boolean
          session_id: string
        }
        Update: {
          card_id?: string
          completed_at?: string
          couple_id?: string
          execution_index?: number
          favorite?: boolean
          id?: string
          night_id?: string
          outcome?: string
          recorded_by?: string
          repeat?: boolean
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "remote_partner_card_history_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "remote_partner_card_history_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "remote_game_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      remote_partner_cards: {
        Row: {
          active: boolean
          couple_id: string
          created_at: string
          id: string
          include_in_random: boolean
          intensity: string
          owner_slot: string
          owner_user_id: string
          text: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          couple_id: string
          created_at?: string
          id?: string
          include_in_random?: boolean
          intensity: string
          owner_slot: string
          owner_user_id: string
          text: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          couple_id?: string
          created_at?: string
          id?: string
          include_in_random?: boolean
          intensity?: string
          owner_slot?: string
          owner_user_id?: string
          text?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "remote_partner_cards_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
        ]
      }
      remote_position_deck_state: {
        Row: {
          couple_id: string
          cycle: number
          last_selected_id: number | null
          selected_ids: number[]
          updated_at: string
        }
        Insert: {
          couple_id: string
          cycle?: number
          last_selected_id?: number | null
          selected_ids?: number[]
          updated_at?: string
        }
        Update: {
          couple_id?: string
          cycle?: number
          last_selected_id?: number | null
          selected_ids?: number[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "remote_position_deck_state_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: true
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
        ]
      }
      remote_position_history: {
        Row: {
          completed_at: string
          couple_id: string
          duration_ms: number
          execution_index: number
          favorite: boolean
          id: string
          night_id: string
          position_id: number
          rating: string
          recorded_by: string
          repeat: boolean
          session_id: string
        }
        Insert: {
          completed_at?: string
          couple_id: string
          duration_ms?: number
          execution_index: number
          favorite?: boolean
          id?: string
          night_id: string
          position_id: number
          rating: string
          recorded_by: string
          repeat?: boolean
          session_id: string
        }
        Update: {
          completed_at?: string
          couple_id?: string
          duration_ms?: number
          execution_index?: number
          favorite?: boolean
          id?: string
          night_id?: string
          position_id?: number
          rating?: string
          recorded_by?: string
          repeat?: boolean
          session_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "remote_position_history_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "remote_position_history_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "remote_game_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      remote_preference_submissions: {
        Row: {
          answers: Json
          couple_id: string
          game_level: string
          player_slot: string
          session_id: string
          submitted_at: string
          updated_at: string
          user_id: string
        }
        Insert: {
          answers: Json
          couple_id: string
          game_level: string
          player_slot: string
          session_id: string
          submitted_at?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          answers?: Json
          couple_id?: string
          game_level?: string
          player_slot?: string
          session_id?: string
          submitted_at?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "remote_preference_submissions_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "remote_preference_submissions_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "remote_game_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      remote_private_game_data: {
        Row: {
          couple_id: string
          created_at: string
          id: string
          owner_slot: string
          owner_user_id: string
          payload: Json
          revealed: boolean
          round_id: string
          session_id: string
          updated_at: string
        }
        Insert: {
          couple_id: string
          created_at?: string
          id?: string
          owner_slot: string
          owner_user_id: string
          payload: Json
          revealed?: boolean
          round_id: string
          session_id: string
          updated_at?: string
        }
        Update: {
          couple_id?: string
          created_at?: string
          id?: string
          owner_slot?: string
          owner_user_id?: string
          payload?: Json
          revealed?: boolean
          round_id?: string
          session_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "remote_private_game_data_couple_id_fkey"
            columns: ["couple_id"]
            isOneToOne: false
            referencedRelation: "couples"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "remote_private_game_data_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: false
            referencedRelation: "remote_game_sessions"
            referencedColumns: ["id"]
          },
        ]
      }
      remote_secret_auction_pools_v2: {
        Row: {
          created_at: string
          items: Json
          session_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          items: Json
          session_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          items?: Json
          session_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "remote_secret_auction_pools_v2_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "remote_night_sessions_v2"
            referencedColumns: ["id"]
          },
        ]
      }
      remote_the_deal_hands_v2: {
        Row: {
          created_at: string
          player1_hand: Json
          player2_hand: Json
          session_id: string
          updated_at: string
        }
        Insert: {
          created_at?: string
          player1_hand: Json
          player2_hand: Json
          session_id: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          player1_hand?: Json
          player2_hand?: Json
          session_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "remote_the_deal_hands_v2_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "remote_night_sessions_v2"
            referencedColumns: ["id"]
          },
        ]
      }
      remote_vault_secrets_v2: {
        Row: {
          code: Json
          created_at: string
          session_id: string
          updated_at: string
        }
        Insert: {
          code: Json
          created_at?: string
          session_id: string
          updated_at?: string
        }
        Update: {
          code?: Json
          created_at?: string
          session_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "remote_vault_secrets_v2_session_id_fkey"
            columns: ["session_id"]
            isOneToOne: true
            referencedRelation: "remote_night_sessions_v2"
            referencedColumns: ["id"]
          },
        ]
      }
      user_command_cards: {
        Row: {
          active: boolean
          created_at: string
          id: string
          intensity: string
          owner_user_id: string
          text: string
          updated_at: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          intensity: string
          owner_user_id: string
          text: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          intensity?: string
          owner_user_id?: string
          text?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      accept_couple_invitation: { Args: { code: string }; Returns: string }
      accept_friend_request: {
        Args: { p_friendship_id: string }
        Returns: boolean
      }
      accept_remote_dare: {
        Args: {
          p_expected_revision: number
          p_round_id: string
          p_session_id: string
        }
        Returns: {
          completed_at: string | null
          couple_id: string
          created_at: string
          created_by: string
          current_game: string | null
          current_player_slot: string | null
          id: string
          phase: string | null
          revision: number
          state: Json
          status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "remote_game_sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      ack_remote_night_guidance_v2: {
        Args: { p_acknowledged: boolean; p_session_id: string }
        Returns: Json
      }
      assert_remote_game_lobby_ready_v2: {
        Args: { p_session_id: string }
        Returns: {
          completed_at: string | null
          created_at: string
          created_by: string
          current_game: string | null
          friendship_id: string
          id: string
          invitation_id: string
          phase: string | null
          player1_id: string
          player2_id: string
          revision: number
          started_at: string | null
          state: Json
          status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "remote_night_sessions_v2"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      assert_remote_runtime_v2: {
        Args: { p_expected_revision?: number; p_session_id: string }
        Returns: {
          completed_at: string | null
          current_turn: string | null
          game_id: string
          revision: number
          session_id: string
          started_at: string
          state: Json
          status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "remote_night_game_runtime_v2"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      block_friend: { Args: { p_friendship_id: string }; Returns: boolean }
      cancel_remote_dare_acceptance: {
        Args: {
          p_expected_revision: number
          p_round_id: string
          p_session_id: string
        }
        Returns: {
          completed_at: string | null
          couple_id: string
          created_at: string
          created_by: string
          current_game: string | null
          current_player_slot: string | null
          id: string
          phase: string | null
          revision: number
          state: Json
          status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "remote_game_sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      cancel_remote_night_invitation: {
        Args: { p_invitation_id: string }
        Returns: boolean
      }
      cancel_remote_night_session_v2: {
        Args: { p_session_id: string }
        Returns: boolean
      }
      cancel_remote_session: {
        Args: { session_id: string }
        Returns: {
          completed_at: string | null
          couple_id: string
          created_at: string
          created_by: string
          current_game: string | null
          current_player_slot: string | null
          id: string
          phase: string | null
          revision: number
          state: Json
          status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "remote_game_sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      complete_remote_session: {
        Args: { expected_revision: number; session_id: string }
        Returns: {
          completed_at: string | null
          couple_id: string
          created_at: string
          created_by: string
          current_game: string | null
          current_player_slot: string | null
          id: string
          phase: string | null
          revision: number
          state: Json
          status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "remote_game_sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      confirm_remote_game_v2: {
        Args: {
          p_confirm: boolean
          p_proposal_version: number
          p_session_id: string
        }
        Returns: Json
      }
      create_couple: { Args: never; Returns: string }
      create_couple_invitation: {
        Args: { invitee_email?: string }
        Returns: {
          expires_at: string
          invite_code: string
        }[]
      }
      create_or_resume_remote_session: { Args: never; Returns: string }
      deal_remote_partner_card_candidates: {
        Args: {
          p_expected_revision: number
          p_night_id: string
          p_session_id: string
          p_source?: string
        }
        Returns: {
          completed_at: string | null
          couple_id: string
          created_at: string
          created_by: string
          current_game: string | null
          current_player_slot: string | null
          id: string
          phase: string | null
          revision: number
          state: Json
          status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "remote_game_sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      deal_remote_position_candidates: {
        Args: {
          p_active_ids: number[]
          p_expected_revision: number
          p_night_id: string
          p_session_id: string
        }
        Returns: {
          completed_at: string | null
          couple_id: string
          created_at: string
          created_by: string
          current_game: string | null
          current_player_slot: string | null
          id: string
          phase: string | null
          revision: number
          state: Json
          status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "remote_game_sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      delete_remote_partner_card: { Args: { p_id: string }; Returns: boolean }
      delete_user_command_card: { Args: { p_id: string }; Returns: boolean }
      end_remote_game_v2: {
        Args: { p_expected_session_revision: number; p_session_id: string }
        Returns: boolean
      }
      enter_remote_runtime_shell_v2: {
        Args: { p_expected_session_revision: number; p_session_id: string }
        Returns: boolean
      }
      finalize_remote_know_me_round: {
        Args: {
          p_expected_revision: number
          p_round_id: string
          p_session_id: string
        }
        Returns: {
          completed_at: string | null
          couple_id: string
          created_at: string
          created_by: string
          current_game: string | null
          current_player_slot: string | null
          id: string
          phase: string | null
          revision: number
          state: Json
          status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "remote_game_sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      finish_remote_dare: {
        Args: {
          p_completed: boolean
          p_expected_revision: number
          p_round_id: string
          p_session_id: string
        }
        Returns: {
          completed_at: string | null
          couple_id: string
          created_at: string
          created_by: string
          current_game: string | null
          current_player_slot: string | null
          id: string
          phase: string | null
          revision: number
          state: Json
          status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "remote_game_sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      finish_remote_partner_card: {
        Args: {
          p_expected_revision: number
          p_favorite?: boolean
          p_night_id: string
          p_outcome: string
          p_repeat?: boolean
          p_session_id: string
        }
        Returns: {
          completed_at: string | null
          couple_id: string
          created_at: string
          created_by: string
          current_game: string | null
          current_player_slot: string | null
          id: string
          phase: string | null
          revision: number
          state: Json
          status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "remote_game_sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      finish_remote_position: {
        Args: {
          p_expected_revision: number
          p_favorite?: boolean
          p_night_id: string
          p_rating: string
          p_repeat?: boolean
          p_session_id: string
        }
        Returns: {
          completed_at: string | null
          couple_id: string
          created_at: string
          created_by: string
          current_game: string | null
          current_player_slot: string | null
          id: string
          phase: string | null
          revision: number
          state: Json
          status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "remote_game_sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      generate_after_hours_public_id: { Args: never; Returns: string }
      get_active_remote_session: {
        Args: never
        Returns: {
          completed_at: string | null
          couple_id: string
          created_at: string
          created_by: string
          current_game: string | null
          current_player_slot: string | null
          id: string
          phase: string | null
          revision: number
          state: Json
          status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "remote_game_sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      get_couple_summary: {
        Args: { target_couple_id: string }
        Returns: {
          avatar_url: string
          display_name: string
          player_slot: string
          user_id: string
        }[]
      }
      get_my_couple: {
        Args: never
        Returns: {
          couple_id: string
          partner_id: string
          pending_invite_code: string
          pending_invite_expires_at: string
          player_slot: string
        }[]
      }
      get_my_friendships: {
        Args: never
        Returns: {
          blocked_by_me: boolean
          created_at: string
          direction: string
          friendship_id: string
          other_avatar_url: string
          other_display_name: string
          other_public_id: string
          other_user_id: string
          status: string
        }[]
      }
      get_my_open_remote_night_session_v2: {
        Args: never
        Returns: {
          created_at: string
          current_game: string
          friendship_id: string
          invitation_id: string
          my_slot: string
          partner_avatar_url: string
          partner_display_name: string
          partner_public_id: string
          partner_user_id: string
          phase: string
          revision: number
          session_id: string
          status: string
        }[]
      }
      get_my_remote_night_invitations: {
        Args: never
        Returns: {
          created_at: string
          direction: string
          expires_at: string
          friendship_id: string
          invitation_id: string
          other_avatar_url: string
          other_display_name: string
          other_public_id: string
          other_user_id: string
          status: string
        }[]
      }
      get_my_user_command_cards: {
        Args: never
        Returns: {
          active: boolean
          created_at: string
          id: string
          intensity: string
          text: string
          updated_at: string
        }[]
      }
      get_remote_chain_reaction_assets_v2: {
        Args: { p_session_id: string }
        Returns: Json
      }
      get_remote_crossroads_choice_status_v2: {
        Args: { p_session_id: string }
        Returns: Json
      }
      get_remote_double_or_nothing_modifier_status_v2: {
        Args: { p_session_id: string }
        Returns: Json
      }
      get_remote_game_lobby_v2: {
        Args: { p_session_id: string }
        Returns: Json
      }
      get_remote_game_resume_v2: {
        Args: { p_session_id: string }
        Returns: Json
      }
      get_remote_game_runtime_v2: {
        Args: { p_session_id: string }
        Returns: Json
      }
      get_remote_intimacy_sync_assets_v2: {
        Args: { p_session_id: string }
        Returns: Json
      }
      get_remote_midnight_draft_assets_v2: {
        Args: { p_session_id: string }
        Returns: Json
      }
      get_remote_midnight_heist_private_status_v2: {
        Args: { p_session_id: string }
        Returns: Json
      }
      get_remote_midnight_memory_assets_v2: {
        Args: { p_session_id: string }
        Returns: Json
      }
      get_remote_night_command_prep: {
        Args: { p_session_id: string }
        Returns: Json
      }
      get_remote_night_preparation_v2: {
        Args: { p_session_id: string }
        Returns: Json
      }
      get_remote_preferences_status: { Args: never; Returns: Json }
      get_remote_secret_auction_assets_v2: {
        Args: { p_session_id: string }
        Returns: Json
      }
      get_remote_secret_sequence_assets_v2: {
        Args: { p_session_id: string }
        Returns: Json
      }
      get_remote_the_deal_assets_v2: {
        Args: { p_session_id: string }
        Returns: Json
      }
      get_remote_vault_private_status_v2: {
        Args: { p_session_id: string }
        Returns: Json
      }
      is_content_admin: { Args: never; Returns: boolean }
      is_couple_member: { Args: { target_couple_id: string }; Returns: boolean }
      lookup_player_by_public_id: {
        Args: { p_public_id: string }
        Returns: {
          avatar_url: string
          display_name: string
          public_id: string
          user_id: string
        }[]
      }
      pause_remote_position_timer: {
        Args: {
          p_expected_revision: number
          p_night_id: string
          p_session_id: string
        }
        Returns: {
          completed_at: string | null
          couple_id: string
          created_at: string
          created_by: string
          current_game: string | null
          current_player_slot: string | null
          id: string
          phase: string | null
          revision: number
          state: Json
          status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "remote_game_sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      propose_remote_game_v2: {
        Args: { p_game_id: string; p_session_id: string }
        Returns: Json
      }
      redraw_remote_dare: {
        Args: {
          p_dare_id: string
          p_expected_revision: number
          p_round_id: string
          p_session_id: string
        }
        Returns: {
          completed_at: string | null
          couple_id: string
          created_at: string
          created_by: string
          current_game: string | null
          current_player_slot: string | null
          id: string
          phase: string | null
          revision: number
          state: Json
          status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "remote_game_sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      reject_friend_request: {
        Args: { p_friendship_id: string }
        Returns: boolean
      }
      remote_board_move_v2: {
        Args: {
          p_expected_runtime_revision: number
          p_piece_id: string
          p_session_id: string
        }
        Returns: Json
      }
      remote_board_roll_v2: {
        Args: { p_expected_runtime_revision: number; p_session_id: string }
        Returns: Json
      }
      remote_caller_slot: {
        Args: { target_couple_id: string }
        Returns: string
      }
      remote_chain_reaction_cashout_vote_v2: {
        Args: {
          p_choice: string
          p_expected_runtime_revision: number
          p_next_module?: string
          p_session_id: string
        }
        Returns: Json
      }
      remote_chain_reaction_module_vote_v2: {
        Args: {
          p_decision: string
          p_expected_runtime_revision: number
          p_position_id?: number
          p_session_id: string
        }
        Returns: Json
      }
      remote_chain_reaction_pick_module_v2: {
        Args: { p_completed: Json; p_pool: Json; p_preferred?: string[] }
        Returns: Json
      }
      remote_commands_draw_v2: {
        Args: { p_expected_runtime_revision: number; p_session_id: string }
        Returns: Json
      }
      remote_commands_finish_v2: {
        Args: {
          p_completed: boolean
          p_expected_runtime_revision: number
          p_session_id: string
        }
        Returns: Json
      }
      remote_crossroads_change_scene_v2: {
        Args: { p_expected_runtime_revision: number; p_session_id: string }
        Returns: Json
      }
      remote_crossroads_next_chapter_v2: {
        Args: { p_expected_runtime_revision: number; p_session_id: string }
        Returns: Json
      }
      remote_crossroads_submit_choice_v2: {
        Args: {
          p_choice: string
          p_expected_runtime_revision: number
          p_session_id: string
        }
        Returns: Json
      }
      remote_dare_draw_v2: {
        Args: {
          p_dare_id: string
          p_expected_runtime_revision: number
          p_session_id: string
        }
        Returns: Json
      }
      remote_dare_finish_v2: {
        Args: {
          p_completed: boolean
          p_expected_runtime_revision: number
          p_session_id: string
        }
        Returns: Json
      }
      remote_dare_intensity_v2: { Args: { p_dare_id: string }; Returns: number }
      remote_dare_redraw_v2: {
        Args: {
          p_dare_id: string
          p_expected_runtime_revision: number
          p_session_id: string
        }
        Returns: Json
      }
      remote_dice_duel_bank_v2: {
        Args: { p_expected_runtime_revision: number; p_session_id: string }
        Returns: Json
      }
      remote_dice_duel_roll_v2: {
        Args: { p_expected_runtime_revision: number; p_session_id: string }
        Returns: Json
      }
      remote_double_or_nothing_choose_stance_v2: {
        Args: {
          p_expected_runtime_revision: number
          p_session_id: string
          p_stance: string
        }
        Returns: Json
      }
      remote_double_or_nothing_next_match_v2: {
        Args: { p_expected_runtime_revision: number; p_session_id: string }
        Returns: Json
      }
      remote_double_or_nothing_reroll_v2: {
        Args: {
          p_expected_runtime_revision: number
          p_reroll: boolean
          p_session_id: string
        }
        Returns: Json
      }
      remote_double_or_nothing_submit_modifier_v2: {
        Args: {
          p_expected_runtime_revision: number
          p_modifier: string
          p_session_id: string
        }
        Returns: Json
      }
      remote_game_complete_with_outcome_v2: {
        Args: {
          p_expected_runtime_revision: number
          p_outcome: Json
          p_session_id: string
        }
        Returns: {
          completed_at: string | null
          current_turn: string | null
          game_id: string
          revision: number
          session_id: string
          started_at: string
          state: Json
          status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "remote_night_game_runtime_v2"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      remote_game_init_draft_state_v2: {
        Args: { p_pool: Json; p_rounds?: number }
        Returns: Json
      }
      remote_game_init_elimination_state_v2: {
        Args: { p_candidates: Json }
        Returns: Json
      }
      remote_game_init_risk_state_v2: { Args: never; Returns: Json }
      remote_game_lobby_allowed_ids_v2: {
        Args: { p_session_id: string }
        Returns: string[]
      }
      remote_game_resolve_card_pool_v2: {
        Args: { p_count?: number; p_eligible_pool: Json; p_excluded?: Json }
        Returns: Json
      }
      remote_game_rng_int_v2: {
        Args: { p_max: number; p_min: number }
        Returns: number
      }
      remote_game_secret_choice_reset_v2: {
        Args: { p_choice_key: string; p_game_id: string; p_session_id: string }
        Returns: undefined
      }
      remote_game_secret_choice_reveal_v2: {
        Args: {
          p_choice_key: string
          p_expected_runtime_revision: number
          p_session_id: string
        }
        Returns: Json
      }
      remote_game_secret_choice_status_v2: {
        Args: { p_choice_key: string; p_session_id: string }
        Returns: Json
      }
      remote_game_secret_choice_submit_v2: {
        Args: {
          p_choice_key: string
          p_expected_runtime_revision: number
          p_payload: Json
          p_session_id: string
        }
        Returns: Json
      }
      remote_intimacy_sync_advance_v2: {
        Args: { p_expected_runtime_revision: number; p_session_id: string }
        Returns: Json
      }
      remote_intimacy_sync_choose_v2: {
        Args: {
          p_choice: string
          p_expected_runtime_revision: number
          p_session_id: string
        }
        Returns: Json
      }
      remote_intimacy_sync_resolve_round_v2: {
        Args: { p_session_id: string; p_state: Json }
        Returns: Json
      }
      remote_intimacy_sync_timeout_v2: {
        Args: { p_expected_runtime_revision: number; p_session_id: string }
        Returns: Json
      }
      remote_know_me_advance_v2: {
        Args: {
          p_expected_runtime_revision: number
          p_round_id: string
          p_session_id: string
          p_skip?: boolean
        }
        Returns: Json
      }
      remote_know_me_start_round_v2: {
        Args: {
          p_expected_runtime_revision: number
          p_question_id: string
          p_session_id: string
        }
        Returns: Json
      }
      remote_know_me_submit_answer_v2: {
        Args: {
          p_answer: string
          p_expected_runtime_revision: number
          p_generated_options: Json
          p_round_id: string
          p_session_id: string
        }
        Returns: Json
      }
      remote_know_me_submit_guess_v2: {
        Args: {
          p_expected_runtime_revision: number
          p_guess: string
          p_round_id: string
          p_session_id: string
        }
        Returns: Json
      }
      remote_last_card_resolve_v2: {
        Args: { p_expected_runtime_revision: number; p_session_id: string }
        Returns: Json
      }
      remote_last_card_vote_v2: {
        Args: {
          p_expected_runtime_revision: number
          p_position_id: number
          p_session_id: string
        }
        Returns: Json
      }
      remote_level_allows_intensity_v2: {
        Args: { p_intensity: number; p_level: string }
        Returns: boolean
      }
      remote_midnight_draft_pick_v2: {
        Args: {
          p_expected_runtime_revision: number
          p_item_key: string
          p_session_id: string
        }
        Returns: Json
      }
      remote_midnight_heist_build_puzzle_v2: {
        Args: { p_stage: number }
        Returns: Json
      }
      remote_midnight_heist_consent_action_v2: {
        Args: {
          p_expected_runtime_revision: number
          p_outcome: string
          p_session_id: string
        }
        Returns: Json
      }
      remote_midnight_heist_submit_v2: {
        Args: {
          p_answer: string
          p_expected_runtime_revision: number
          p_session_id: string
        }
        Returns: Json
      }
      remote_midnight_memory_flip_v2: {
        Args: {
          p_expected_runtime_revision: number
          p_session_id: string
          p_slot: number
        }
        Returns: Json
      }
      remote_midnight_memory_power_v2: {
        Args: {
          p_expected_runtime_revision: number
          p_session_id: string
          p_use_power: boolean
        }
        Returns: Json
      }
      remote_midnight_memory_resolve_v2: {
        Args: { p_expected_runtime_revision: number; p_session_id: string }
        Returns: Json
      }
      remote_mixed_draw_v2: {
        Args: { p_expected_runtime_revision: number; p_session_id: string }
        Returns: Json
      }
      remote_mixed_finish_v2: {
        Args: {
          p_completed: boolean
          p_expected_runtime_revision: number
          p_rating?: string
          p_session_id: string
        }
        Returns: Json
      }
      remote_partner_card_candidate_ids: {
        Args: {
          p_couple_id: string
          p_hand_size?: number
          p_offered_ids: string[]
          p_selected_night: string[]
          p_source?: string
          p_viewer_slot: string
        }
        Returns: string[]
      }
      remote_partner_card_is_locked: {
        Args: { p_card_id: string; p_couple_id: string }
        Returns: boolean
      }
      remote_position_candidate_ids: {
        Args: {
          p_active_ids: number[]
          p_couple_id: string
          p_hand_size?: number
          p_offered_ids: number[]
          p_selected_night: number[]
        }
        Returns: number[]
      }
      remote_positions_deal_v2: {
        Args: { p_expected_runtime_revision: number; p_session_id: string }
        Returns: Json
      }
      remote_positions_finish_card_v2: {
        Args: {
          p_expected_runtime_revision: number
          p_favorite?: boolean
          p_rating: string
          p_repeat?: boolean
          p_session_id: string
        }
        Returns: Json
      }
      remote_positions_select_v2: {
        Args: {
          p_expected_runtime_revision: number
          p_position_id: number
          p_session_id: string
        }
        Returns: Json
      }
      remote_positions_start_execution_v2: {
        Args: { p_expected_runtime_revision: number; p_session_id: string }
        Returns: Json
      }
      remote_question_intensity_v2: {
        Args: { p_question_id: string }
        Returns: number
      }
      remote_question_type_v2: {
        Args: { p_question_id: string }
        Returns: string
      }
      remote_secret_auction_advance_v2: {
        Args: { p_expected_runtime_revision: number; p_session_id: string }
        Returns: Json
      }
      remote_secret_auction_bid_v2: {
        Args: {
          p_bid: number
          p_expected_runtime_revision: number
          p_session_id: string
        }
        Returns: Json
      }
      remote_secret_auction_resolve_round_v2: {
        Args: { p_session_id: string; p_state: Json }
        Returns: Json
      }
      remote_secret_sequence_allowed_kinds_v2: {
        Args: { p_session_id: string }
        Returns: string[]
      }
      remote_secret_sequence_command_intensity_v2: {
        Args: { p_intensity: string }
        Returns: number
      }
      remote_secret_sequence_dare_allowed_v2: {
        Args: { p_dare_id: string; p_level: string; p_mutual_ids: Json }
        Returns: boolean
      }
      remote_secret_sequence_dare_category_v2: {
        Args: { p_dare_id: string }
        Returns: string
      }
      remote_secret_sequence_lock_v2: {
        Args: {
          p_expected_runtime_revision: number
          p_plan: Json
          p_session_id: string
        }
        Returns: Json
      }
      remote_secret_sequence_public_item_v2: {
        Args: { p_item: Json; p_owner_slot: string; p_session_id: string }
        Returns: Json
      }
      remote_secret_sequence_reveal_next_v2: {
        Args: { p_expected_runtime_revision: number; p_session_id: string }
        Returns: Json
      }
      remote_secret_sequence_vote_v2: {
        Args: {
          p_choice: string
          p_expected_runtime_revision: number
          p_session_id: string
        }
        Returns: Json
      }
      remote_the_deal_advance_v2: {
        Args: { p_expected_runtime_revision: number; p_session_id: string }
        Returns: Json
      }
      remote_the_deal_decide_v2: {
        Args: {
          p_decision: string
          p_expected_runtime_revision: number
          p_session_id: string
        }
        Returns: Json
      }
      remote_the_deal_offer_v2: {
        Args: {
          p_expected_runtime_revision: number
          p_item_key: string
          p_session_id: string
        }
        Returns: Json
      }
      remote_the_deal_score_v2: { Args: { p_hand: Json }; Returns: Json }
      remote_truth_draw_v2: {
        Args: {
          p_expected_runtime_revision: number
          p_question_id: string
          p_session_id: string
        }
        Returns: Json
      }
      remote_truth_finish_v2: {
        Args: {
          p_expected_runtime_revision: number
          p_session_id: string
          p_skipped?: boolean
        }
        Returns: Json
      }
      remote_truth_intensity_v2: {
        Args: { p_question_id: string }
        Returns: number
      }
      remote_v2_other_slot: { Args: { p_slot: string }; Returns: string }
      remote_v2_slot_for_user: {
        Args: {
          p_session: Database["public"]["Tables"]["remote_night_sessions_v2"]["Row"]
          p_user_id: string
        }
        Returns: string
      }
      remote_vault_choose_key_v2: {
        Args: {
          p_expected_runtime_revision: number
          p_key: string
          p_session_id: string
        }
        Returns: Json
      }
      remote_vault_consent_action_v2: {
        Args: {
          p_expected_runtime_revision: number
          p_outcome: string
          p_session_id: string
        }
        Returns: Json
      }
      remote_vault_roll_die_v2: {
        Args: { p_expected_runtime_revision: number; p_session_id: string }
        Returns: Json
      }
      remote_vault_submit_code_v2: {
        Args: {
          p_code: string
          p_expected_runtime_revision: number
          p_session_id: string
        }
        Returns: Json
      }
      remove_friend: { Args: { p_friendship_id: string }; Returns: boolean }
      respond_remote_night_invitation: {
        Args: { p_accept: boolean; p_invitation_id: string }
        Returns: string
      }
      save_remote_partner_card: {
        Args: {
          p_active?: boolean
          p_id: string
          p_include_in_random?: boolean
          p_intensity: string
          p_text: string
        }
        Returns: {
          active: boolean
          couple_id: string
          created_at: string
          id: string
          include_in_random: boolean
          intensity: string
          owner_slot: string
          owner_user_id: string
          text: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "remote_partner_cards"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      save_user_command_card: {
        Args: {
          p_active?: boolean
          p_id: string
          p_intensity: string
          p_text: string
        }
        Returns: {
          active: boolean
          created_at: string
          id: string
          intensity: string
          owner_user_id: string
          text: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "user_command_cards"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      select_remote_partner_card: {
        Args: {
          p_card_id: string
          p_expected_revision: number
          p_night_id: string
          p_session_id: string
        }
        Returns: {
          completed_at: string | null
          couple_id: string
          created_at: string
          created_by: string
          current_game: string | null
          current_player_slot: string | null
          id: string
          phase: string | null
          revision: number
          state: Json
          status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "remote_game_sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      select_remote_position_card: {
        Args: {
          p_expected_revision: number
          p_night_id: string
          p_position_id: number
          p_session_id: string
        }
        Returns: {
          completed_at: string | null
          couple_id: string
          created_at: string
          created_by: string
          current_game: string | null
          current_player_slot: string | null
          id: string
          phase: string | null
          revision: number
          state: Json
          status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "remote_game_sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      send_friend_request: { Args: { p_public_id: string }; Returns: string }
      send_remote_night_invitation: {
        Args: { p_friendship_id: string }
        Returns: string
      }
      set_remote_night_command_selection: {
        Args: {
          p_custom_cards?: Json
          p_saved_card_ids?: string[]
          p_session_id: string
        }
        Returns: Json
      }
      set_remote_night_commands_ready: {
        Args: { p_ready: boolean; p_session_id: string }
        Returns: Json
      }
      set_remote_night_ready_v2: {
        Args: { p_ready: boolean; p_session_id: string }
        Returns: Json
      }
      start_locked_remote_chain_reaction_v2: {
        Args: {
          p_active_position_ids: Json
          p_expected_session_revision: number
          p_question_ids: Json
          p_session_id: string
        }
        Returns: Json
      }
      start_locked_remote_crossroads_v2: {
        Args: { p_expected_session_revision: number; p_session_id: string }
        Returns: Json
      }
      start_locked_remote_dice_duel_v2: {
        Args: {
          p_expected_session_revision: number
          p_session_id: string
          p_target_score?: number
        }
        Returns: Json
      }
      start_locked_remote_double_or_nothing_v2: {
        Args: {
          p_active_position_ids: Json
          p_expected_session_revision: number
          p_session_id: string
        }
        Returns: Json
      }
      start_locked_remote_game_v2: {
        Args: {
          p_config?: Json
          p_expected_session_revision: number
          p_session_id: string
        }
        Returns: Json
      }
      start_locked_remote_intimacy_sync_v2: {
        Args: {
          p_active_position_ids: Json
          p_expected_session_revision: number
          p_session_id: string
        }
        Returns: Json
      }
      start_locked_remote_know_dare_v2: {
        Args: {
          p_expected_session_revision: number
          p_session_id: string
          p_target_count?: number
        }
        Returns: Json
      }
      start_locked_remote_last_card_v2: {
        Args: {
          p_active_position_ids: Json
          p_expected_session_revision: number
          p_session_id: string
        }
        Returns: Json
      }
      start_locked_remote_midnight_draft_v2: {
        Args: {
          p_active_position_ids: Json
          p_expected_session_revision: number
          p_session_id: string
        }
        Returns: Json
      }
      start_locked_remote_midnight_heist_v2: {
        Args: { p_expected_session_revision: number; p_session_id: string }
        Returns: Json
      }
      start_locked_remote_midnight_memory_v2: {
        Args: {
          p_active_position_ids: Json
          p_expected_session_revision: number
          p_session_id: string
        }
        Returns: Json
      }
      start_locked_remote_secret_auction_v2: {
        Args: {
          p_active_position_ids: Json
          p_expected_session_revision: number
          p_session_id: string
        }
        Returns: Json
      }
      start_locked_remote_secret_sequence_v2: {
        Args: {
          p_active_position_ids: Json
          p_expected_session_revision: number
          p_session_id: string
        }
        Returns: Json
      }
      start_locked_remote_the_deal_v2: {
        Args: {
          p_active_position_ids: Json
          p_expected_session_revision: number
          p_session_id: string
        }
        Returns: Json
      }
      start_locked_remote_truth_v2: {
        Args: {
          p_expected_session_revision: number
          p_session_id: string
          p_target_count?: number
        }
        Returns: Json
      }
      start_locked_remote_vault_v2: {
        Args: { p_expected_session_revision: number; p_session_id: string }
        Returns: Json
      }
      start_remote_dare_round: {
        Args: {
          p_dare_id: string
          p_expected_revision: number
          p_session_id: string
        }
        Returns: {
          completed_at: string | null
          couple_id: string
          created_at: string
          created_by: string
          current_game: string | null
          current_player_slot: string | null
          id: string
          phase: string | null
          revision: number
          state: Json
          status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "remote_game_sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      start_remote_know_me_round: {
        Args: {
          p_expected_revision: number
          p_question_id: string
          p_session_id: string
        }
        Returns: {
          completed_at: string | null
          couple_id: string
          created_at: string
          created_by: string
          current_game: string | null
          current_player_slot: string | null
          id: string
          phase: string | null
          revision: number
          state: Json
          status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "remote_game_sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      start_remote_partner_card_execution: {
        Args: {
          p_expected_revision: number
          p_night_id: string
          p_session_id: string
        }
        Returns: {
          completed_at: string | null
          couple_id: string
          created_at: string
          created_by: string
          current_game: string | null
          current_player_slot: string | null
          id: string
          phase: string | null
          revision: number
          state: Json
          status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "remote_game_sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      start_remote_partner_card_night: {
        Args: {
          p_expected_revision: number
          p_layout: string
          p_session_id: string
          p_source?: string
          p_target_count: number
        }
        Returns: {
          completed_at: string | null
          couple_id: string
          created_at: string
          created_by: string
          current_game: string | null
          current_player_slot: string | null
          id: string
          phase: string | null
          revision: number
          state: Json
          status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "remote_game_sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      start_remote_position_execution: {
        Args: {
          p_expected_revision: number
          p_night_id: string
          p_session_id: string
        }
        Returns: {
          completed_at: string | null
          couple_id: string
          created_at: string
          created_by: string
          current_game: string | null
          current_player_slot: string | null
          id: string
          phase: string | null
          revision: number
          state: Json
          status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "remote_game_sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      start_remote_position_night: {
        Args: {
          p_active_ids: number[]
          p_expected_revision: number
          p_layout: string
          p_session_id: string
          p_target_count: number
        }
        Returns: {
          completed_at: string | null
          couple_id: string
          created_at: string
          created_by: string
          current_game: string | null
          current_player_slot: string | null
          id: string
          phase: string | null
          revision: number
          state: Json
          status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "remote_game_sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      start_remote_position_timer: {
        Args: {
          p_expected_revision: number
          p_night_id: string
          p_session_id: string
        }
        Returns: {
          completed_at: string | null
          couple_id: string
          created_at: string
          created_by: string
          current_game: string | null
          current_player_slot: string | null
          id: string
          phase: string | null
          revision: number
          state: Json
          status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "remote_game_sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      submit_remote_know_me_answer: {
        Args: {
          p_answer: string
          p_expected_revision: number
          p_generated_options: Json
          p_round_id: string
          p_session_id: string
        }
        Returns: {
          completed_at: string | null
          couple_id: string
          created_at: string
          created_by: string
          current_game: string | null
          current_player_slot: string | null
          id: string
          phase: string | null
          revision: number
          state: Json
          status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "remote_game_sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      submit_remote_know_me_guess: {
        Args: {
          p_expected_revision: number
          p_guess: string
          p_round_id: string
          p_session_id: string
        }
        Returns: {
          completed_at: string | null
          couple_id: string
          created_at: string
          created_by: string
          current_game: string | null
          current_player_slot: string | null
          id: string
          phase: string | null
          revision: number
          state: Json
          status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "remote_game_sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      submit_remote_night_preferences_v2: {
        Args: { p_answers: Json; p_level: string; p_session_id: string }
        Returns: Json
      }
      submit_remote_preferences: {
        Args: { p_answers: Json; p_level: string }
        Returns: Json
      }
      sync_remote_game_lobby_v2: {
        Args: { p_session_id: string }
        Returns: undefined
      }
      sync_remote_night_command_prep_state: {
        Args: { p_session_id: string }
        Returns: undefined
      }
      sync_remote_night_preparation_v2: {
        Args: { p_session_id: string }
        Returns: undefined
      }
      unblock_friend: { Args: { p_friendship_id: string }; Returns: boolean }
      update_remote_session: {
        Args: {
          expected_revision: number
          next_current_game?: string
          next_current_player_slot?: string
          next_phase?: string
          next_state?: Json
          session_id: string
        }
        Returns: {
          completed_at: string | null
          couple_id: string
          created_at: string
          created_by: string
          current_game: string | null
          current_player_slot: string | null
          id: string
          phase: string | null
          revision: number
          state: Json
          status: string
          updated_at: string
        }
        SetofOptions: {
          from: "*"
          to: "remote_game_sessions"
          isOneToOne: true
          isSetofReturn: false
        }
      }
    }
    Enums: {
      [_ in never]: never
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {},
  },
} as const
