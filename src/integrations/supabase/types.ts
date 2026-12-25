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
    PostgrestVersion: "17.2"
  }
  public: {
    Tables: {
      clients: {
        Row: {
          contact_name: string
          created_at: string
          email: string
          id: string
          inn: string
          manager: string
          name: string
          name_key: string
          phone: string
          source: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          contact_name?: string
          created_at?: string
          email?: string
          id?: string
          inn?: string
          manager?: string
          name: string
          name_key?: string
          phone?: string
          source?: string
          user_id?: string
        }
        Update: {
          contact_name?: string
          created_at?: string
          email?: string
          id?: string
          inn?: string
          manager?: string
          name?: string
          name_key?: string
          phone?: string
          source?: string
          user_id?: string
        }
        Relationships: []
      }
      crm_connections: {
        Row: {
          account_label: string
          created_at: string
          id: string
          last_error: string
          last_sync_at: string | null
          last_sync_count: number
          provider: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          account_label?: string
          created_at?: string
          id?: string
          last_error?: string
          last_sync_at?: string | null
          last_sync_count?: number
          provider: string
          user_id: string
        }
        Update: {
          account_label?: string
          created_at?: string
          id?: string
          last_error?: string
          last_sync_at?: string | null
          last_sync_count?: number
          provider?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_connections_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      crm_credentials: {
        Row: {
          base_url: string
          connection_id: string
          login: string
          secret_encrypted: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          base_url: string
          connection_id: string
          login?: string
          secret_encrypted: string
          updated_at?: string
        }
        Update: {
          base_url?: string
          connection_id?: string
          login?: string
          secret_encrypted?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "crm_credentials_connection_id_fkey"
            columns: ["connection_id"]
            isOneToOne: true
            referencedRelation: "crm_connections"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          account_type: string
          company_name: string
          created_at: string
          full_name: string
          id: string
          inn: string
          job_title: string
          kpp: string
          legal_address: string
          ogrn: string
          phone: string
        }
        ComputedFields: never
        Insert: {
          account_type?: string
          company_name?: string
          created_at?: string
          full_name?: string
          id: string
          inn?: string
          job_title?: string
          kpp?: string
          legal_address?: string
          ogrn?: string
          phone?: string
        }
        Update: {
          account_type?: string
          company_name?: string
          created_at?: string
          full_name?: string
          id?: string
          inn?: string
          job_title?: string
          kpp?: string
          legal_address?: string
          ogrn?: string
          phone?: string
        }
        Relationships: []
      }
      saved_searches: {
        Row: {
          active_only: boolean
          created_at: string
          exclude_words: string[]
          id: string
          keywords: string[]
          name: string
          niche: string
          platforms: string[]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          active_only?: boolean
          created_at?: string
          exclude_words?: string[]
          id?: string
          keywords?: string[]
          name: string
          niche?: string
          platforms?: string[]
          user_id?: string
        }
        Update: {
          active_only?: boolean
          created_at?: string
          exclude_words?: string[]
          id?: string
          keywords?: string[]
          name?: string
          niche?: string
          platforms?: string[]
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "saved_searches_user_id_fkey"
            columns: ["user_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tenders: {
        Row: {
          contact_email: string
          contact_name: string
          contact_phone: string
          created_at: string
          customer: string
          customer_address: string
          customer_full_name: string
          customer_inn: string
          customer_key: string
          deadline_at: string | null
          description: string
          details_loaded_at: string | null
          id: string
          is_favorite: boolean
          matched_keywords: string[]
          niche: string
          note: string
          platform: string
          price: string
          published_at: string | null
          region: string
          source_id: string
          status: string
          summary: string
          summary_at: string | null
          title: string
          url: string
          user_id: string
          work_status: string
        }
        ComputedFields: never
        Insert: {
          contact_email?: string
          contact_name?: string
          contact_phone?: string
          created_at?: string
          customer?: string
          customer_address?: string
          customer_full_name?: string
          customer_inn?: string
          customer_key?: string
          deadline_at?: string | null
          description?: string
          details_loaded_at?: string | null
          id?: string
          is_favorite?: boolean
          matched_keywords?: string[]
          niche?: string
          note?: string
          platform: string
          price?: string
          published_at?: string | null
          region?: string
          source_id: string
          status?: string
          summary?: string
          summary_at?: string | null
          title: string
          url?: string
          user_id?: string
          work_status?: string
        }
        Update: {
          contact_email?: string
          contact_name?: string
          contact_phone?: string
          created_at?: string
          customer?: string
          customer_address?: string
          customer_full_name?: string
          customer_inn?: string
          customer_key?: string
          deadline_at?: string | null
          description?: string
          details_loaded_at?: string | null
          id?: string
          is_favorite?: boolean
          matched_keywords?: string[]
          niche?: string
          note?: string
          platform?: string
          price?: string
          published_at?: string | null
          region?: string
          source_id?: string
          status?: string
          summary?: string
          summary_at?: string | null
          title?: string
          url?: string
          user_id?: string
          work_status?: string
        }
        Relationships: []
      }
    }
    Views: {
      tender_client_matches: {
        Row: {
          client_id: string | null
          client_inn: string | null
          client_name: string | null
          contact_name: string | null
          customer: string | null
          customer_inn: string | null
          deadline_at: string | null
          description: string | null
          email: string | null
          is_favorite: boolean | null
          manager: string | null
          match_kind: string | null
          phone: string | null
          platform: string | null
          price: string | null
          published_at: string | null
          region: string | null
          summary: string | null
          tender_contact_email: string | null
          tender_contact_name: string | null
          tender_contact_phone: string | null
          tender_id: string | null
          title: string | null
          url: string | null
          user_id: string | null
          work_status: string | null
        }
        ComputedFields: never
        Relationships: []
      }
    }
    Functions: {
      import_clients: {
        Args: { rows: Json; source_name: string }
        Returns: number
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
