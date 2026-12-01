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
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      activities: {
        Row: {
          created_at: string
          details: Json
          entry_date: string
          id: string
          idempotency_key: string | null
          kind: string
          level: number | null
          recorded_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          details?: Json
          entry_date: string
          id?: string
          idempotency_key?: string | null
          kind: string
          level?: number | null
          recorded_at: string
          user_id: string
        }
        Update: {
          created_at?: string
          details?: Json
          entry_date?: string
          id?: string
          idempotency_key?: string | null
          kind?: string
          level?: number | null
          recorded_at?: string
          user_id?: string
        }
        Relationships: []
      }
      diary_entries: {
        Row: {
          created_at: string
          entry_date: string
          id: string
          nutrition: Json
          product_id: string | null
          quantity: number
          user_id: string
        }
        Insert: {
          created_at?: string
          entry_date: string
          id?: string
          nutrition?: Json
          product_id?: string | null
          quantity: number
          user_id: string
        }
        Update: {
          created_at?: string
          entry_date?: string
          id?: string
          nutrition?: Json
          product_id?: string | null
          quantity?: number
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "diary_entries_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      drinks: {
        Row: {
          created_at: string
          drink_name: string | null
          drink_type_id: string | null
          entry_date: string
          id: string
          kind: string
          recorded_at: string
          user_id: string
          volume_ml: number
        }
        Insert: {
          created_at?: string
          drink_name?: string | null
          drink_type_id?: string | null
          entry_date?: string
          id?: string
          kind: string
          recorded_at: string
          user_id: string
          volume_ml: number
        }
        Update: {
          created_at?: string
          drink_name?: string | null
          drink_type_id?: string | null
          entry_date?: string
          id?: string
          kind?: string
          recorded_at?: string
          user_id?: string
          volume_ml?: number
        }
        Relationships: [
          {
            foreignKeyName: "drinks_user_drink_type_fkey"
            columns: ["user_id", "drink_type_id", "kind"]
            isOneToOne: false
            referencedRelation: "user_drink_types"
            referencedColumns: ["user_id", "id", "kind"]
          },
        ]
      }
      goals: {
        Row: {
          active: boolean
          created_at: string
          id: string
          kind: string
          target: number
          unit: string
          user_id: string
        }
        Insert: {
          active?: boolean
          created_at?: string
          id?: string
          kind: string
          target: number
          unit: string
          user_id: string
        }
        Update: {
          active?: boolean
          created_at?: string
          id?: string
          kind?: string
          target?: number
          unit?: string
          user_id?: string
        }
        Relationships: []
      }
      ingredients: {
        Row: {
          created_at: string
          id: string
          name: string
        }
        Insert: {
          created_at?: string
          id?: string
          name: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
        }
        Relationships: []
      }
      logs: {
        Row: {
          calories: number
          carbs: number
          created_at: string
          date: string
          fats: number
          id: string
          idempotency_key: string | null
          product_id: string | null
          proteins: number
          quantity: number
          user_id: string
          vitamins: Json
        }
        Insert: {
          calories?: number
          carbs?: number
          created_at?: string
          date: string
          fats?: number
          id?: string
          idempotency_key?: string | null
          product_id?: string | null
          proteins?: number
          quantity?: number
          user_id: string
          vitamins?: Json
        }
        Update: {
          calories?: number
          carbs?: number
          created_at?: string
          date?: string
          fats?: number
          id?: string
          idempotency_key?: string | null
          product_id?: string | null
          proteins?: number
          quantity?: number
          user_id?: string
          vitamins?: Json
        }
        Relationships: [
          {
            foreignKeyName: "logs_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      meal_reminder_deliveries: {
        Row: {
          attempts: number
          last_error: string | null
          locked_until: string
          period: string
          reminder_date: string
          sent_at: string | null
          status: string
          user_id: string
        }
        Insert: {
          attempts?: number
          last_error?: string | null
          locked_until?: string
          period: string
          reminder_date: string
          sent_at?: string | null
          status?: string
          user_id: string
        }
        Update: {
          attempts?: number
          last_error?: string | null
          locked_until?: string
          period?: string
          reminder_date?: string
          sent_at?: string | null
          status?: string
          user_id?: string
        }
        Relationships: []
      }
      meal_reminder_settings: {
        Row: {
          day_at: string
          enabled: boolean
          evening_at: string
          morning_at: string
          schedule_mode: string
          updated_at: string
          user_id: string
        }
        Insert: {
          day_at?: string
          enabled?: boolean
          evening_at?: string
          morning_at?: string
          schedule_mode?: string
          updated_at?: string
          user_id: string
        }
        Update: {
          day_at?: string
          enabled?: boolean
          evening_at?: string
          morning_at?: string
          schedule_mode?: string
          updated_at?: string
          user_id?: string
        }
        Relationships: []
      }
      products: {
        Row: {
          chars: Json
          composition: string[]
          created_at: string
          id: string
          idempotency_key: string | null
          irritant_ingredient: string | null
          irritant_reason: string | null
          name: string
          package_size: number | null
          package_unit: string | null
          quantity: number
          user_id: string
        }
        Insert: {
          chars?: Json
          composition?: string[]
          created_at?: string
          id?: string
          idempotency_key?: string | null
          irritant_ingredient?: string | null
          irritant_reason?: string | null
          name: string
          package_size?: number | null
          package_unit?: string | null
          quantity: number
          user_id: string
        }
        Update: {
          chars?: Json
          composition?: string[]
          created_at?: string
          id?: string
          idempotency_key?: string | null
          irritant_ingredient?: string | null
          irritant_reason?: string | null
          name?: string
          package_size?: number | null
          package_unit?: string | null
          quantity?: number
          user_id?: string
        }
        Relationships: []
      }
      profiles: {
        Row: {
          consent_health: boolean
          consent_photos: boolean
          created_at: string
          daily_targets: Json
          day_end: string
          day_start: string
          id: string
          locale: string
          mood_periods: Json
          plan_preset: string
          timezone: string
          updated_at: string
        }
        Insert: {
          consent_health?: boolean
          consent_photos?: boolean
          created_at?: string
          daily_targets?: Json
          day_end?: string
          day_start?: string
          id: string
          locale?: string
          mood_periods?: Json
          plan_preset?: string
          timezone?: string
          updated_at?: string
        }
        Update: {
          consent_health?: boolean
          consent_photos?: boolean
          created_at?: string
          daily_targets?: Json
          day_end?: string
          day_start?: string
          id?: string
          locale?: string
          mood_periods?: Json
          plan_preset?: string
          timezone?: string
          updated_at?: string
        }
        Relationships: []
      }
      push_subscriptions: {
        Row: {
          auth: string
          created_at: string
          endpoint: string
          id: string
          p256dh: string
          user_id: string
        }
        Insert: {
          auth: string
          created_at?: string
          endpoint: string
          id?: string
          p256dh: string
          user_id: string
        }
        Update: {
          auth?: string
          created_at?: string
          endpoint?: string
          id?: string
          p256dh?: string
          user_id?: string
        }
        Relationships: []
      }
      reaction_observations: {
        Row: {
          created_at: string
          drink_id: string | null
          food_log_id: string | null
          id: string
          note: string | null
          observed_at: string
          user_id: string
        }
        Insert: {
          created_at?: string
          drink_id?: string | null
          food_log_id?: string | null
          id?: string
          note?: string | null
          observed_at: string
          user_id: string
        }
        Update: {
          created_at?: string
          drink_id?: string | null
          food_log_id?: string | null
          id?: string
          note?: string | null
          observed_at?: string
          user_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "reaction_observations_drink_id_fkey"
            columns: ["drink_id"]
            isOneToOne: false
            referencedRelation: "drinks"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "reaction_observations_food_log_id_fkey"
            columns: ["food_log_id"]
            isOneToOne: false
            referencedRelation: "logs"
            referencedColumns: ["id"]
          },
        ]
      }
      user_drink_types: {
        Row: {
          created_at: string
          id: string
          irritant_ingredient: string | null
          irritant_reason: string | null
          kind: string
          name: string
          name_key: string | null
          user_id: string
        }
        Insert: {
          created_at?: string
          id?: string
          irritant_ingredient?: string | null
          irritant_reason?: string | null
          kind: string
          name: string
          name_key?: string | null
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          irritant_ingredient?: string | null
          irritant_reason?: string | null
          kind?: string
          name?: string
          name_key?: string | null
          user_id?: string
        }
        Relationships: []
      }
      wellbeing_entries: {
        Row: {
          created_at: string
          entry_date: string
          id: string
          kind: string
          recorded_at: string
          user_id: string
          value: Json
        }
        Insert: {
          created_at?: string
          entry_date?: string
          id?: string
          kind: string
          recorded_at: string
          user_id: string
          value: Json
        }
        Update: {
          created_at?: string
          entry_date?: string
          id?: string
          kind?: string
          recorded_at?: string
          user_id?: string
          value?: Json
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      claim_due_meal_reminders: {
        Args: never
        Returns: {
          auth: string
          endpoint: string
          missing_food: boolean
          missing_mood: boolean
          p256dh: string
          period: string
          reminder_date: string
          user_id: string
        }[]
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
