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
    PostgrestVersion: "14.4"
  }
  public: {
    Tables: {
      balance_adjustments: {
        Row: {
          adjustment_date: string
          amount: number
          created_at: string
          description: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          adjustment_date?: string
          amount?: number
          created_at?: string
          description: string
          id?: string
          user_id: string
        }
        Update: {
          adjustment_date?: string
          amount?: number
          created_at?: string
          description?: string
          id?: string
          user_id?: string
        }
        Relationships: []
      }
      cooperation_changes: {
        Row: {
          cooperation_id: string
          created_at: string
          delta: number
          description: string
          id: string
          new_total: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          cooperation_id: string
          created_at?: string
          delta?: number
          description?: string
          id?: string
          new_total?: number
          user_id: string
        }
        Update: {
          cooperation_id?: string
          created_at?: string
          delta?: number
          description?: string
          id?: string
          new_total?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "cooperation_changes_cooperation_id_fkey"
            columns: ["cooperation_id"]
            isOneToOne: false
            referencedRelation: "cooperations"
            referencedColumns: ["id"]
          },
        ]
      }
      cooperations: {
        Row: {
          child_accounts: NonNullable<Json>
          created_at: string
          id: string
          name: string
          previous_total: number
          salary: number
          total: number
          treasure: number
          type: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          child_accounts?: NonNullable<Json>
          created_at?: string
          id?: string
          name?: string
          previous_total?: number
          salary?: number
          total?: number
          treasure?: number
          type?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          child_accounts?: NonNullable<Json>
          created_at?: string
          id?: string
          name?: string
          previous_total?: number
          salary?: number
          total?: number
          treasure?: number
          type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      dutching_history: {
        Row: {
          created_at: string
          guaranteed_return: number
          id: string
          observation: string | null
          odds: number[]
          profit: number
          roi: number
          stakes: number[]
          total_invested: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          guaranteed_return: number
          id?: string
          observation?: string | null
          odds: number[]
          profit: number
          roi: number
          stakes: number[]
          total_invested: number
          user_id: string
        }
        Update: {
          created_at?: string
          guaranteed_return?: number
          id?: string
          observation?: string | null
          odds?: number[]
          profit?: number
          roi?: number
          stakes?: number[]
          total_invested?: number
          user_id?: string
        }
        Relationships: []
      }
      expense_categories: {
        Row: {
          color: string
          created_at: string
          id: string
          name: string
          user_id: string | null
        }
        ComputedFields: never
        Insert: {
          color?: string
          created_at?: string
          id?: string
          name: string
          user_id?: string | null
        }
        Update: {
          color?: string
          created_at?: string
          id?: string
          name?: string
          user_id?: string | null
        }
        Relationships: []
      }
      expenses: {
        Row: {
          amount: number
          category_id: string | null
          created_at: string
          description: string
          expense_date: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          category_id?: string | null
          created_at?: string
          description: string
          expense_date?: string
          id?: string
          user_id: string
        }
        Update: {
          amount?: number
          category_id?: string | null
          created_at?: string
          description?: string
          expense_date?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "expenses_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "expense_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      goals: {
        Row: {
          created_at: string
          current_amount: number
          deadline: string | null
          goal_type: Database["public"]["Enums"]["goal_type"]
          id: string
          start_date: string
          target_amount: number
          title: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          current_amount?: number
          deadline?: string | null
          goal_type?: Database["public"]["Enums"]["goal_type"]
          id?: string
          start_date?: string
          target_amount: number
          title: string
          user_id: string
        }
        Update: {
          created_at?: string
          current_amount?: number
          deadline?: string | null
          goal_type?: Database["public"]["Enums"]["goal_type"]
          id?: string
          start_date?: string
          target_amount?: number
          title?: string
          user_id?: string
        }
        Relationships: []
      }
      notifications: {
        Row: {
          created_at: string
          id: string
          link: string | null
          message: string
          read: boolean
          title: string
          type: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          link?: string | null
          message: string
          read?: boolean
          title: string
          type?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          link?: string | null
          message?: string
          read?: boolean
          title?: string
          type?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      operation_methods: {
        Row: {
          color: string
          created_at: string
          created_by: string | null
          id: string
          name: string
        }
        ComputedFields: never
        Insert: {
          color?: string
          created_at?: string
          created_by?: string | null
          id?: string
          name: string
        }
        Update: {
          color?: string
          created_at?: string
          created_by?: string | null
          id?: string
          name?: string
        }
        Relationships: []
      }
      operational_expenses: {
        Row: {
          amount: number
          category_id: string | null
          created_at: string
          description: string
          expense_date: string
          id: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          category_id?: string | null
          created_at?: string
          description: string
          expense_date?: string
          id?: string
          user_id: string
        }
        Update: {
          amount?: number
          category_id?: string | null
          created_at?: string
          description?: string
          expense_date?: string
          id?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "operational_expenses_category_id_fkey"
            columns: ["category_id"]
            isOneToOne: false
            referencedRelation: "expense_categories"
            referencedColumns: ["id"]
          },
        ]
      }
      operations: {
        Row: {
          created_at: string
          id: string
          invested_amount: number
          method_id: string | null
          notes: string | null
          operation_date: string
          return_amount: number
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          invested_amount?: number
          method_id?: string | null
          notes?: string | null
          operation_date?: string
          return_amount?: number
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          invested_amount?: number
          method_id?: string | null
          notes?: string | null
          operation_date?: string
          return_amount?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "operations_method_id_fkey"
            columns: ["method_id"]
            isOneToOne: false
            referencedRelation: "operation_methods"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          avatar_url: string | null
          created_at: string
          email: string | null
          full_name: string | null
          id: string
          notification_settings: Json | null
          updated_at: string
          username: string | null
          whatsapp: string | null
        }
        ComputedFields: never
        Insert: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id: string
          notification_settings?: Json | null
          updated_at?: string
          username?: string | null
          whatsapp?: string | null
        }
        Update: {
          avatar_url?: string | null
          created_at?: string
          email?: string | null
          full_name?: string | null
          id?: string
          notification_settings?: Json | null
          updated_at?: string
          username?: string | null
          whatsapp?: string | null
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string | null
          endpoint: string
          id: string
          p256dh: string
          user_agent: string | null
          user_id: string
        }
        ComputedFields: never
        Insert: {
          auth: string
          created_at?: string | null
          endpoint: string
          id?: string
          p256dh: string
          user_agent?: string | null
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string | null
          endpoint?: string
          id?: string
          p256dh?: string
          user_agent?: string | null
          user_id?: string
        }
        Relationships: []
      }
      suggestions: {
        Row: {
          admin_response: string | null
          created_at: string
          description: string
          id: string
          is_anonymous: boolean
          responded_at: string | null
          status: string
          title: string
          updated_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          admin_response?: string | null
          created_at?: string
          description: string
          id?: string
          is_anonymous?: boolean
          responded_at?: string | null
          status?: string
          title: string
          updated_at?: string
          user_id: string
        }
        Update: {
          admin_response?: string | null
          created_at?: string
          description?: string
          id?: string
          is_anonymous?: boolean
          responded_at?: string | null
          status?: string
          title?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      team_activity: {
        Row: {
          amount: number
          body: string
          created_at: string
          id: string
          kind: string
          manager_id: string
          method_name: string | null
          operator_id: string
          operator_name: string | null
          previous_amount: number | null
          source_id: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          amount?: number
          body?: string
          created_at?: string
          id?: string
          kind: string
          manager_id: string
          method_name?: string | null
          operator_id: string
          operator_name?: string | null
          previous_amount?: number | null
          source_id?: string | null
          title: string
        }
        Update: {
          amount?: number
          body?: string
          created_at?: string
          id?: string
          kind?: string
          manager_id?: string
          method_name?: string | null
          operator_id?: string
          operator_name?: string | null
          previous_amount?: number | null
          source_id?: string | null
          title?: string
        }
        Relationships: []
      }
      team_members: {
        Row: {
          created_at: string
          id: string
          manager_id: string
          nickname: string | null
          operator_id: string
          team_name: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          manager_id: string
          nickname?: string | null
          operator_id: string
          team_name?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          manager_id?: string
          nickname?: string | null
          operator_id?: string
          team_name?: string | null
        }
        Relationships: []
      }
      teams: {
        Row: {
          created_at: string
          id: string
          manager_id: string
          name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          manager_id: string
          name?: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          id?: string
          manager_id?: string
          name?: string
          updated_at?: string
        }
        Relationships: []
      }
      tutorial_links: {
        Row: {
          created_at: string
          display_order: number
          id: string
          title: string
          tutorial_id: string
          url: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          display_order?: number
          id?: string
          title: string
          tutorial_id: string
          url: string
        }
        Update: {
          created_at?: string
          display_order?: number
          id?: string
          title?: string
          tutorial_id?: string
          url?: string
        }
        Relationships: [
          {
            foreignKeyName: "tutorial_links_tutorial_id_fkey"
            columns: ["tutorial_id"]
            isOneToOne: false
            referencedRelation: "tutorials"
            referencedColumns: ["id"]
          },
        ]
      }
      tutorials: {
        Row: {
          category: string
          created_at: string
          created_by: string | null
          description: string | null
          duration_minutes: number | null
          id: string
          thumbnail_url: string | null
          title: string
          updated_at: string
          video_url: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          duration_minutes?: number | null
          id?: string
          thumbnail_url?: string | null
          title: string
          updated_at?: string
          video_url: string
        }
        Update: {
          category?: string
          created_at?: string
          created_by?: string | null
          description?: string | null
          duration_minutes?: number | null
          id?: string
          thumbnail_url?: string | null
          title?: string
          updated_at?: string
          video_url?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      chamar_funcao_notificacao: {
        Args: { p_corpo: Json; p_funcao: string }
        Returns: undefined
      }
      check_product_availability: {
        Args: { product_id: string; requested_quantity?: number }
        Returns: Json
      }
      check_product_stock: { Args: { product_id: string }; Returns: boolean }
      fmt_brl: { Args: { v: number }; Returns: string }
      fmt_brl_sinal: { Args: { v: number }; Returns: string }
      get_financial_summary: {
        Args: { p_end: string; p_start: string; p_user?: string }
        Returns: {
          coop_records: number
          cooperation_invested: number
          cooperation_profit: number
          cpa_profit: number
          cpa_records: number
          expenses: number
          gross_profit: number
          history_mismatches: number
          net_profit: number
          operational_expenses: number
          operations_count: number
          operations_invested: number
          total_invested: number
          total_return: number
          user_id: string
        }[]
      }
      get_my_team: { Args: Record<PropertyKey, never>; Returns: Json }
      get_product_stock_count: { Args: { product_id: string }; Returns: number }
      get_team_operator_ids: {
        Args: { _manager_id: string }
        Returns: string[]
      }
      get_team_stats: {
        Args: { p_end: string; p_manager: string; p_start: string }
        Returns: {
          avatar_url: string
          email: string
          full_name: string
          net_profit: number
          nickname: string
          operator_id: string
          total_expenses: number
          total_invested: number
          total_operations: number
          total_profit: number
          total_return: number
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      is_manager_of: {
        Args: { _manager_id: string; _operator_id: string }
        Returns: boolean
      }
      save_cooperation_record: {
        Args: {
          p_child_accounts: Json
          p_id: string
          p_name: string
          p_salary: number
          p_treasure: number
          p_type: string
        }
        Returns: {
          created: boolean
          delta: number
          total: number
        }[]
      }
      verificar_segredo_notificacao: {
        Args: { p_segredo: string }
        Returns: boolean
      }
    }
    Enums: {
      app_role: "admin" | "user"
      goal_type: "monthly" | "daily" | "weekly"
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
    Enums: {
      app_role: ["admin", "user"],
      goal_type: ["monthly", "daily", "weekly"],
    },
  },
} as const
