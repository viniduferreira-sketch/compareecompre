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
      admin_access_emails: {
        Row: {
          added_by: string | null
          created_at: string
          email: string
          is_owner: boolean
        }
        ComputedFields: never
        Insert: {
          added_by?: string | null
          created_at?: string
          email: string
          is_owner?: boolean
        }
        Update: {
          added_by?: string | null
          created_at?: string
          email?: string
          is_owner?: boolean
        }
        Relationships: []
      }
      admin_catalog_snapshot: {
        Row: {
          id: boolean
          refreshed_at: string
          summary: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          id?: boolean
          refreshed_at: string
          summary: NonNullable<Json>
        }
        Update: {
          id?: boolean
          refreshed_at?: string
          summary?: NonNullable<Json>
        }
        Relationships: []
      }
      affiliate_settings: {
        Row: {
          monthly_goal: number
          singleton: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          monthly_goal?: number
          singleton?: boolean
          updated_at?: string
        }
        Update: {
          monthly_goal?: number
          singleton?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      affiliate_sources: {
        Row: {
          key: string
          label: string
          last_attempt_at: string | null
          last_error: string | null
          last_success_at: string | null
        }
        ComputedFields: never
        Insert: {
          key: string
          label: string
          last_attempt_at?: string | null
          last_error?: string | null
          last_success_at?: string | null
        }
        Update: {
          key?: string
          label?: string
          last_attempt_at?: string | null
          last_error?: string | null
          last_success_at?: string | null
        }
        Relationships: []
      }
      affiliate_store_stats: {
        Row: {
          account: string
          approved_commission: number
          clicks: number | null
          declined_commission: number
          id: string
          network: string
          origin: string
          pending_commission: number
          period_month: string
          sales: number
          store: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account?: string
          approved_commission?: number
          clicks?: number | null
          declined_commission?: number
          id?: string
          network: string
          origin?: string
          pending_commission?: number
          period_month: string
          sales?: number
          store: string
          updated_at?: string
        }
        Update: {
          account?: string
          approved_commission?: number
          clicks?: number | null
          declined_commission?: number
          id?: string
          network?: string
          origin?: string
          pending_commission?: number
          period_month?: string
          sales?: number
          store?: string
          updated_at?: string
        }
        Relationships: []
      }
      affiliate_transactions: {
        Row: {
          account: string
          commission: number
          external_id: string
          id: string
          network: string
          origin: string
          raw: Json | null
          sale_amount: number
          status: string
          store: string
          transaction_date: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          account?: string
          commission?: number
          external_id: string
          id?: string
          network: string
          origin?: string
          raw?: Json | null
          sale_amount?: number
          status: string
          store?: string
          transaction_date: string
          updated_at?: string
        }
        Update: {
          account?: string
          commission?: number
          external_id?: string
          id?: string
          network?: string
          origin?: string
          raw?: Json | null
          sale_amount?: number
          status?: string
          store?: string
          transaction_date?: string
          updated_at?: string
        }
        Relationships: []
      }
      autores: {
        Row: {
          ativo: boolean
          biografia: string
          foto_url: string
          id: string
          nome: string
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          biografia?: string
          foto_url?: string
          id?: string
          nome: string
        }
        Update: {
          ativo?: boolean
          biografia?: string
          foto_url?: string
          id?: string
          nome?: string
        }
        Relationships: []
      }
      awin_allowed_merchants: {
        Row: {
          created_at: string
          merchant_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          merchant_name: string
        }
        Update: {
          created_at?: string
          merchant_name?: string
        }
        Relationships: []
      }
      awin_feed_import_results: {
        Row: {
          created_at: string
          erro: string | null
          feed_id: string
          import_id: string
          linhas: number
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          erro?: string | null
          feed_id: string
          import_id: string
          linhas?: number
          status: string
        }
        Update: {
          created_at?: string
          erro?: string | null
          feed_id?: string
          import_id?: string
          linhas?: number
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "awin_feed_import_results_import_id_fkey"
            columns: ["import_id"]
            isOneToOne: false
            referencedRelation: "catalog_imports"
            referencedColumns: ["id"]
          },
        ]
      }
      awin_feed_settings: {
        Row: {
          secret_migrated: boolean
          singleton: boolean
        }
        ComputedFields: never
        Insert: {
          secret_migrated?: boolean
          singleton?: boolean
        }
        Update: {
          secret_migrated?: boolean
          singleton?: boolean
        }
        Relationships: []
      }
      awin_feeds: {
        Row: {
          anunciantes: string[]
          ativo: boolean
          created_at: string
          id: string
          nome: string
          origem_segredo: boolean
          ultima_importacao_em: string | null
          ultima_importacao_linhas: number | null
          ultimo_teste_em: string | null
          ultimo_teste_status: string | null
          url: string
        }
        ComputedFields: never
        Insert: {
          anunciantes?: string[]
          ativo?: boolean
          created_at?: string
          id?: string
          nome?: string
          origem_segredo?: boolean
          ultima_importacao_em?: string | null
          ultima_importacao_linhas?: number | null
          ultimo_teste_em?: string | null
          ultimo_teste_status?: string | null
          url: string
        }
        Update: {
          anunciantes?: string[]
          ativo?: boolean
          created_at?: string
          id?: string
          nome?: string
          origem_segredo?: boolean
          ultima_importacao_em?: string | null
          ultima_importacao_linhas?: number | null
          ultimo_teste_em?: string | null
          ultimo_teste_status?: string | null
          url?: string
        }
        Relationships: []
      }
      awin_import_merchant_slots: {
        Row: {
          batch: number
          granted: number
          import_id: string
          merchant: string
        }
        ComputedFields: never
        Insert: {
          batch: number
          granted: number
          import_id: string
          merchant: string
        }
        Update: {
          batch?: number
          granted?: number
          import_id?: string
          merchant?: string
        }
        Relationships: [
          {
            foreignKeyName: "awin_import_merchant_slots_import_id_fkey"
            columns: ["import_id"]
            isOneToOne: false
            referencedRelation: "catalog_imports"
            referencedColumns: ["id"]
          },
        ]
      }
      awin_merchant_rules: {
        Row: {
          category_terms: string[]
          excluded_category_terms: string[]
          id: string
          max_products: number
          merchant: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category_terms?: string[]
          excluded_category_terms?: string[]
          id?: string
          max_products: number
          merchant: string
          updated_at?: string
        }
        Update: {
          category_terms?: string[]
          excluded_category_terms?: string[]
          id?: string
          max_products?: number
          merchant?: string
          updated_at?: string
        }
        Relationships: []
      }
      blog_comment_budget: {
        Row: {
          minute: string
          singleton: boolean
          used: number
        }
        ComputedFields: never
        Insert: {
          minute: string
          singleton?: boolean
          used: number
        }
        Update: {
          minute?: string
          singleton?: boolean
          used?: number
        }
        Relationships: []
      }
      blog_comments: {
        Row: {
          admin_replied_at: string | null
          admin_reply: string | null
          approved_at: string | null
          author_email: string | null
          author_name: string
          content: string
          created_at: string
          id: string
          post_slug: string
          status: string
        }
        ComputedFields: never
        Insert: {
          admin_replied_at?: string | null
          admin_reply?: string | null
          approved_at?: string | null
          author_email?: string | null
          author_name: string
          content: string
          created_at?: string
          id?: string
          post_slug: string
          status?: string
        }
        Update: {
          admin_replied_at?: string | null
          admin_reply?: string | null
          approved_at?: string | null
          author_email?: string | null
          author_name?: string
          content?: string
          created_at?: string
          id?: string
          post_slug?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "blog_comments_post_slug_fkey"
            columns: ["post_slug"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["slug"]
          },
        ]
      }
      catalog_import_batches: {
        Row: {
          batch: number
          discard_reasons: Json | null
          import_id: string
          indexed: number
          skipped: number
        }
        ComputedFields: never
        Insert: {
          batch: number
          discard_reasons?: Json | null
          import_id: string
          indexed?: number
          skipped?: number
        }
        Update: {
          batch?: number
          discard_reasons?: Json | null
          import_id?: string
          indexed?: number
          skipped?: number
        }
        Relationships: [
          {
            foreignKeyName: "catalog_import_batches_import_id_fkey"
            columns: ["import_id"]
            isOneToOne: false
            referencedRelation: "catalog_imports"
            referencedColumns: ["id"]
          },
        ]
      }
      catalog_imports: {
        Row: {
          created_at: string
          error: string | null
          finished_at: string | null
          github_run_id: string | null
          id: string
          next_page: number | null
          source: string
          status: string
          sync_cursor: Json | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error?: string | null
          finished_at?: string | null
          github_run_id?: string | null
          id?: string
          next_page?: number | null
          source?: string
          status?: string
          sync_cursor?: Json | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          error?: string | null
          finished_at?: string | null
          github_run_id?: string | null
          id?: string
          next_page?: number | null
          source?: string
          status?: string
          sync_cursor?: Json | null
          updated_at?: string
        }
        Relationships: []
      }
      catalog_item_attrs: {
        Row: {
          attrs: NonNullable<Json>
          object_id: string
        }
        ComputedFields: never
        Insert: {
          attrs: NonNullable<Json>
          object_id: string
        }
        Update: {
          attrs?: NonNullable<Json>
          object_id?: string
        }
        Relationships: []
      }
      catalog_items: {
        Row: {
          attr_group_pending: boolean | null
          attributes_version: number | null
          brand: string | null
          category_name: string | null
          department: string | null
          discount_percent: number | null
          dk: number
          free_shipping: boolean | null
          image_missing: boolean | null
          last_synced_ts: number
          medicine: boolean | null
          object_id: string
          popularity: number
          price: number | null
          price_review_status: string | null
          product_type: string | null
          quality_status: string | null
          site_hidden: boolean | null
          site_type: string | null
          source: string
          status: string | null
          store: string | null
          taxonomy_version: number | null
        }
        ComputedFields: never
        Insert: {
          attr_group_pending?: boolean | null
          attributes_version?: number | null
          brand?: string | null
          category_name?: string | null
          department?: string | null
          discount_percent?: number | null
          dk: number
          free_shipping?: boolean | null
          image_missing?: boolean | null
          last_synced_ts: number
          medicine?: boolean | null
          object_id: string
          popularity?: number
          price?: number | null
          price_review_status?: string | null
          product_type?: string | null
          quality_status?: string | null
          site_hidden?: boolean | null
          site_type?: string | null
          source: string
          status?: string | null
          store?: string | null
          taxonomy_version?: number | null
        }
        Update: {
          attr_group_pending?: boolean | null
          attributes_version?: number | null
          brand?: string | null
          category_name?: string | null
          department?: string | null
          discount_percent?: number | null
          dk?: number
          free_shipping?: boolean | null
          image_missing?: boolean | null
          last_synced_ts?: number
          medicine?: boolean | null
          object_id?: string
          popularity?: number
          price?: number | null
          price_review_status?: string | null
          product_type?: string | null
          quality_status?: string | null
          site_hidden?: boolean | null
          site_type?: string | null
          source?: string
          status?: string | null
          store?: string | null
          taxonomy_version?: number | null
        }
        Relationships: []
      }
      catalog_search: {
        Row: {
          attr_group_pending: boolean | null
          attributes_version: number | null
          attrs: NonNullable<Json>
          brand: string | null
          category_name: string | null
          department: string | null
          department_type: string | null
          discount_percent: number | null
          dkey: string
          free_shipping: boolean | null
          group_key: string | null
          gtin: string | null
          image_missing: boolean | null
          last_synced_ts: number
          medicine: boolean | null
          model: string | null
          object_id: string
          popularity: number
          price: number | null
          price_review_status: string | null
          product_type: string | null
          quality_status: string | null
          site_hidden: boolean | null
          site_type: string | null
          source: string
          status: string | null
          store: string | null
          taxonomy_version: number | null
        }
        ComputedFields: never
        Insert: {
          attr_group_pending?: boolean | null
          attributes_version?: number | null
          attrs?: NonNullable<Json>
          brand?: string | null
          category_name?: string | null
          department?: string | null
          department_type?: string | null
          discount_percent?: number | null
          dkey: string
          free_shipping?: boolean | null
          group_key?: string | null
          gtin?: string | null
          image_missing?: boolean | null
          last_synced_ts: number
          medicine?: boolean | null
          model?: string | null
          object_id: string
          popularity?: number
          price?: number | null
          price_review_status?: string | null
          product_type?: string | null
          quality_status?: string | null
          site_hidden?: boolean | null
          site_type?: string | null
          source: string
          status?: string | null
          store?: string | null
          taxonomy_version?: number | null
        }
        Update: {
          attr_group_pending?: boolean | null
          attributes_version?: number | null
          attrs?: NonNullable<Json>
          brand?: string | null
          category_name?: string | null
          department?: string | null
          department_type?: string | null
          discount_percent?: number | null
          dkey?: string
          free_shipping?: boolean | null
          group_key?: string | null
          gtin?: string | null
          image_missing?: boolean | null
          last_synced_ts?: number
          medicine?: boolean | null
          model?: string | null
          object_id?: string
          popularity?: number
          price?: number | null
          price_review_status?: string | null
          product_type?: string | null
          quality_status?: string | null
          site_hidden?: boolean | null
          site_type?: string | null
          source?: string
          status?: string | null
          store?: string | null
          taxonomy_version?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "catalog_search_object_id_fkey"
            columns: ["object_id"]
            isOneToOne: true
            referencedRelation: "partner_catalog"
            referencedColumns: ["object_id"]
          },
        ]
      }
      catalog_search_backfill_state: {
        Row: {
          cursor: string
          done: boolean
          singleton: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cursor: string
          done?: boolean
          singleton?: boolean
          updated_at?: string
        }
        Update: {
          cursor?: string
          done?: boolean
          singleton?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      catalog_search_cache: {
        Row: {
          expires_at: string
          key: string
          result: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          expires_at: string
          key: string
          result: NonNullable<Json>
        }
        Update: {
          expires_at?: string
          key?: string
          result?: NonNullable<Json>
        }
        Relationships: []
      }
      catalog_search_text: {
        Row: {
          fts: unknown
          object_id: string
          title_norm: string
        }
        ComputedFields: never
        Insert: {
          fts: unknown
          object_id: string
          title_norm: string
        }
        Update: {
          fts?: unknown
          object_id?: string
          title_norm?: string
        }
        Relationships: [
          {
            foreignKeyName: "catalog_search_text_object_id_fkey"
            columns: ["object_id"]
            isOneToOne: true
            referencedRelation: "partner_catalog"
            referencedColumns: ["object_id"]
          },
        ]
      }
      categorias: {
        Row: {
          id: string
          nome: string
          slug: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          nome: string
          slug: string
        }
        Update: {
          id?: string
          nome?: string
          slug?: string
        }
        Relationships: []
      }
      category_content: {
        Row: {
          faq: NonNullable<Json>
          guide_slugs: string[]
          introduction: string
          slug: string
        }
        ComputedFields: never
        Insert: {
          faq?: NonNullable<Json>
          guide_slugs?: string[]
          introduction?: string
          slug: string
        }
        Update: {
          faq?: NonNullable<Json>
          guide_slugs?: string[]
          introduction?: string
          slug?: string
        }
        Relationships: []
      }
      chatbot_leads: {
        Row: {
          comentario_original: string
          comment_id: string
          confirmation_text: string | null
          confirmed_at: string | null
          consent_prompt: string
          created_at: string
          error_message: string | null
          id: string
          nome: string | null
          page_id: string
          private_reply_at: string | null
          psid: string | null
          refused_at: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          comentario_original: string
          comment_id: string
          confirmation_text?: string | null
          confirmed_at?: string | null
          consent_prompt: string
          created_at?: string
          error_message?: string | null
          id?: string
          nome?: string | null
          page_id: string
          private_reply_at?: string | null
          psid?: string | null
          refused_at?: string | null
          status?: string
        }
        Update: {
          comentario_original?: string
          comment_id?: string
          confirmation_text?: string | null
          confirmed_at?: string | null
          consent_prompt?: string
          created_at?: string
          error_message?: string | null
          id?: string
          nome?: string | null
          page_id?: string
          private_reply_at?: string | null
          psid?: string | null
          refused_at?: string | null
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "chatbot_leads_page_id_fkey"
            columns: ["page_id"]
            isOneToOne: false
            referencedRelation: "facebook_connected_pages"
            referencedColumns: ["page_id"]
          },
        ]
      }
      chatbot_page_config: {
        Row: {
          mensagem_confirmacao: string
          mensagem_privada: string
          page_id: string
          palavras_confirmacao: string[]
          palavras_gatilho: string[]
          palavras_recusa: string[]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          mensagem_confirmacao?: string
          mensagem_privada?: string
          page_id: string
          palavras_confirmacao?: string[]
          palavras_gatilho?: string[]
          palavras_recusa?: string[]
          updated_at?: string
        }
        Update: {
          mensagem_confirmacao?: string
          mensagem_privada?: string
          page_id?: string
          palavras_confirmacao?: string[]
          palavras_gatilho?: string[]
          palavras_recusa?: string[]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "chatbot_page_config_page_id_fkey"
            columns: ["page_id"]
            isOneToOne: true
            referencedRelation: "facebook_connected_pages"
            referencedColumns: ["page_id"]
          },
        ]
      }
      chatbot_received_messages: {
        Row: {
          id: string
          lead_id: string | null
          message_id: string
          page_id: string
          psid: string
          received_at: string
          text: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          lead_id?: string | null
          message_id: string
          page_id: string
          psid: string
          received_at: string
          text: string
        }
        Update: {
          id?: string
          lead_id?: string | null
          message_id?: string
          page_id?: string
          psid?: string
          received_at?: string
          text?: string
        }
        Relationships: [
          {
            foreignKeyName: "chatbot_received_messages_lead_id_fkey"
            columns: ["lead_id"]
            isOneToOne: false
            referencedRelation: "chatbot_leads"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "chatbot_received_messages_page_id_fkey"
            columns: ["page_id"]
            isOneToOne: false
            referencedRelation: "facebook_connected_pages"
            referencedColumns: ["page_id"]
          },
        ]
      }
      contact_messages: {
        Row: {
          created_at: string
          email: string
          id: string
          message: string
          name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          message: string
          name: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          message?: string
          name?: string
        }
        Relationships: []
      }
      facebook_chatbot_events: {
        Row: {
          created_at: string
          error_message: string | null
          event_id: string
          page_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          event_id: string
          page_id: string
          status?: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          event_id?: string
          page_id?: string
          status?: string
        }
        Relationships: []
      }
      facebook_chatbot_oauth_states: {
        Row: {
          browser_hash: string
          consumed_at: string | null
          expires_at: string
          state_hash: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          browser_hash: string
          consumed_at?: string | null
          expires_at: string
          state_hash: string
          user_id: string
        }
        Update: {
          browser_hash?: string
          consumed_at?: string | null
          expires_at?: string
          state_hash?: string
          user_id?: string
        }
        Relationships: []
      }
      facebook_connected_pages: {
        Row: {
          ativo: boolean
          connected_at: string
          connected_by: string
          id: string
          last_error: string | null
          page_access_token: string
          page_id: string
          page_name: string
          page_picture_url: string | null
          responses_enabled: boolean
          subscribed_at: string | null
        }
        ComputedFields: never
        Insert: {
          ativo?: boolean
          connected_at?: string
          connected_by: string
          id?: string
          last_error?: string | null
          page_access_token: string
          page_id: string
          page_name: string
          page_picture_url?: string | null
          responses_enabled?: boolean
          subscribed_at?: string | null
        }
        Update: {
          ativo?: boolean
          connected_at?: string
          connected_by?: string
          id?: string
          last_error?: string | null
          page_access_token?: string
          page_id?: string
          page_name?: string
          page_picture_url?: string | null
          responses_enabled?: boolean
          subscribed_at?: string | null
        }
        Relationships: []
      }
      facebook_posts: {
        Row: {
          attempted_at: string | null
          created_at: string
          error_message: string | null
          facebook_post_id: string | null
          id: string
          image_url: string | null
          link_url: string | null
          published_at: string | null
          scheduled_at: string
          status: string
          text: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          attempted_at?: string | null
          created_at?: string
          error_message?: string | null
          facebook_post_id?: string | null
          id?: string
          image_url?: string | null
          link_url?: string | null
          published_at?: string | null
          scheduled_at?: string
          status?: string
          text: string
          updated_at?: string
        }
        Update: {
          attempted_at?: string | null
          created_at?: string
          error_message?: string | null
          facebook_post_id?: string | null
          id?: string
          image_url?: string | null
          link_url?: string | null
          published_at?: string | null
          scheduled_at?: string
          status?: string
          text?: string
          updated_at?: string
        }
        Relationships: []
      }
      home_showcases: {
        Row: {
          active: boolean
          category_slug: string
          id: string
          label: string
          max_price: number | null
          min_price: number | null
          sort_order: number
          store_quota: number | null
          stores: string[]
          subtitle: string
          terms: string[]
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          category_slug: string
          id?: string
          label?: string
          max_price?: number | null
          min_price?: number | null
          sort_order?: number
          store_quota?: number | null
          stores?: string[]
          subtitle?: string
          terms?: string[]
          title: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          category_slug?: string
          id?: string
          label?: string
          max_price?: number | null
          min_price?: number | null
          sort_order?: number
          store_quota?: number | null
          stores?: string[]
          subtitle?: string
          terms?: string[]
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      import_attribute_checks: {
        Row: {
          batch: number
          checked: number
          created_at: string
          id: string
          import_id: string | null
          lost: number
          lost_examples: NonNullable<Json>
          source: string
          without_attributes: number
        }
        ComputedFields: never
        Insert: {
          batch?: number
          checked?: number
          created_at?: string
          id?: string
          import_id?: string | null
          lost?: number
          lost_examples?: NonNullable<Json>
          source: string
          without_attributes?: number
        }
        Update: {
          batch?: number
          checked?: number
          created_at?: string
          id?: string
          import_id?: string | null
          lost?: number
          lost_examples?: NonNullable<Json>
          source?: string
          without_attributes?: number
        }
        Relationships: []
      }
      ml_pilot_daily: {
        Row: {
          created_at: string
          daily_limit: number | null
          day: string
          included_new: number
          with_block: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          daily_limit?: number | null
          day: string
          included_new?: number
          with_block?: NonNullable<Json>
        }
        Update: {
          created_at?: string
          daily_limit?: number | null
          day?: string
          included_new?: number
          with_block?: NonNullable<Json>
        }
        Relationships: []
      }
      ml_pilot_departments: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          department: string
          enabled: boolean
          gate_green: number | null
          gate_matched: number | null
          gate_measured_at: string | null
          gate_sample: number | null
          gate_started_at: string | null
          position: number
          state: string
          state_note: string | null
          trial_started_at: string | null
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          department: string
          enabled?: boolean
          gate_green?: number | null
          gate_matched?: number | null
          gate_measured_at?: string | null
          gate_sample?: number | null
          gate_started_at?: string | null
          position: number
          state?: string
          state_note?: string | null
          trial_started_at?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          department?: string
          enabled?: boolean
          gate_green?: number | null
          gate_matched?: number | null
          gate_measured_at?: string | null
          gate_sample?: number | null
          gate_started_at?: string | null
          position?: number
          state?: string
          state_note?: string | null
          trial_started_at?: string | null
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      ml_pilot_events: {
        Row: {
          at: string
          department: string | null
          id: number
          kind: string
          note: string
        }
        ComputedFields: never
        Insert: {
          at?: string
          department?: string | null
          id?: never
          kind: string
          note: string
        }
        Update: {
          at?: string
          department?: string | null
          id?: never
          kind?: string
          note?: string
        }
        Relationships: []
      }
      ml_pilot_offers: {
        Row: {
          affiliate_url: string
          catalog_product_id: string
          free_shipping: boolean
          id: string
          item_id: string
          mercado_lider: string | null
          object_id: string
          official_store: boolean
          price: number
          reputation_level: string
          seller_id: number
          seller_nickname: string
          seller_sales: number | null
          source: string
          verified_at: string
        }
        ComputedFields: never
        Insert: {
          affiliate_url: string
          catalog_product_id: string
          free_shipping?: boolean
          id?: string
          item_id: string
          mercado_lider?: string | null
          object_id: string
          official_store?: boolean
          price: number
          reputation_level: string
          seller_id: number
          seller_nickname: string
          seller_sales?: number | null
          source?: string
          verified_at?: string
        }
        Update: {
          affiliate_url?: string
          catalog_product_id?: string
          free_shipping?: boolean
          id?: string
          item_id?: string
          mercado_lider?: string | null
          object_id?: string
          official_store?: boolean
          price?: number
          reputation_level?: string
          seller_id?: number
          seller_nickname?: string
          seller_sales?: number | null
          source?: string
          verified_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "ml_pilot_offers_object_id_fkey"
            columns: ["object_id"]
            isOneToOne: false
            referencedRelation: "ml_pilot_products"
            referencedColumns: ["object_id"]
          },
        ]
      }
      ml_pilot_products: {
        Row: {
          active: boolean
          catalog_product_id: string | null
          created_at: string
          department: string
          gate_sample: boolean
          green_offers: number | null
          gtin: string
          included_at: string | null
          last_checked_at: string | null
          last_error: string | null
          match_status: string
          measured_at: string | null
          next_check_at: string
          object_id: string
          our_item_id: string | null
          our_price: number | null
          popularity: number
          price_spread: number | null
          roster_seen_at: string | null
          source: string
          stage: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active?: boolean
          catalog_product_id?: string | null
          created_at?: string
          department: string
          gate_sample?: boolean
          green_offers?: number | null
          gtin: string
          included_at?: string | null
          last_checked_at?: string | null
          last_error?: string | null
          match_status?: string
          measured_at?: string | null
          next_check_at?: string
          object_id: string
          our_item_id?: string | null
          our_price?: number | null
          popularity?: number
          price_spread?: number | null
          roster_seen_at?: string | null
          source: string
          stage?: string
          title?: string
          updated_at?: string
        }
        Update: {
          active?: boolean
          catalog_product_id?: string | null
          created_at?: string
          department?: string
          gate_sample?: boolean
          green_offers?: number | null
          gtin?: string
          included_at?: string | null
          last_checked_at?: string | null
          last_error?: string | null
          match_status?: string
          measured_at?: string | null
          next_check_at?: string
          object_id?: string
          our_item_id?: string | null
          our_price?: number | null
          popularity?: number
          price_spread?: number | null
          roster_seen_at?: string | null
          source?: string
          stage?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      ml_pilot_runs: {
        Row: {
          finished_at: string | null
          id: number
          items_calls: number
          kind: string
          matched: number
          note: string | null
          offers: number
          products: number
          rate_limited: number
          search_calls: number
          started_at: string
          user_calls: number
        }
        ComputedFields: never
        Insert: {
          finished_at?: string | null
          id?: never
          items_calls?: number
          kind: string
          matched?: number
          note?: string | null
          offers?: number
          products?: number
          rate_limited?: number
          search_calls?: number
          started_at?: string
          user_calls?: number
        }
        Update: {
          finished_at?: string | null
          id?: never
          items_calls?: number
          kind?: string
          matched?: number
          note?: string | null
          offers?: number
          products?: number
          rate_limited?: number
          search_calls?: number
          started_at?: string
          user_calls?: number
        }
        Relationships: []
      }
      ml_pilot_sellers: {
        Row: {
          checked_at: string
          level_id: string | null
          nickname: string
          power_seller_status: string | null
          sales: number | null
          seller_id: number
        }
        ComputedFields: never
        Insert: {
          checked_at?: string
          level_id?: string | null
          nickname: string
          power_seller_status?: string | null
          sales?: number | null
          seller_id: number
        }
        Update: {
          checked_at?: string
          level_id?: string | null
          nickname?: string
          power_seller_status?: string | null
          sales?: number | null
          seller_id?: number
        }
        Relationships: []
      }
      ml_pilot_settings: {
        Row: {
          backoff_level: number
          backoff_until: string | null
          cycle_overrun_at: string | null
          daily_limit: number
          daily_limit_effective: number
          enabled: boolean
          expansion_day: string | null
          expansion_pause_reason: string | null
          expansion_paused: boolean
          expansion_paused_at: string | null
          roster_cursor: string | null
          roster_refreshed_at: string | null
          roster_started_at: string | null
          singleton: boolean
          updated_at: string
          updated_by: string | null
        }
        ComputedFields: never
        Insert: {
          backoff_level?: number
          backoff_until?: string | null
          cycle_overrun_at?: string | null
          daily_limit?: number
          daily_limit_effective?: number
          enabled?: boolean
          expansion_day?: string | null
          expansion_pause_reason?: string | null
          expansion_paused?: boolean
          expansion_paused_at?: string | null
          roster_cursor?: string | null
          roster_refreshed_at?: string | null
          roster_started_at?: string | null
          singleton?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Update: {
          backoff_level?: number
          backoff_until?: string | null
          cycle_overrun_at?: string | null
          daily_limit?: number
          daily_limit_effective?: number
          enabled?: boolean
          expansion_day?: string | null
          expansion_pause_reason?: string | null
          expansion_paused?: boolean
          expansion_paused_at?: string | null
          roster_cursor?: string | null
          roster_refreshed_at?: string | null
          roster_started_at?: string | null
          singleton?: boolean
          updated_at?: string
          updated_by?: string | null
        }
        Relationships: []
      }
      offer_sync_category_leases: {
        Row: {
          category: string
          execution_id: string
          expires_at: string
        }
        ComputedFields: never
        Insert: {
          category: string
          execution_id: string
          expires_at: string
        }
        Update: {
          category?: string
          execution_id?: string
          expires_at?: string
        }
        Relationships: []
      }
      offers: {
        Row: {
          affiliate_url: string
          created_at: string
          discount_percent: number | null
          external_id: string | null
          free_shipping: boolean
          id: string
          original_price: number | null
          price: number
          product_id: string
          store_name: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          affiliate_url: string
          created_at?: string
          discount_percent?: number | null
          external_id?: string | null
          free_shipping?: boolean
          id?: string
          original_price?: number | null
          price: number
          product_id: string
          store_name: string
          updated_at?: string
        }
        Update: {
          affiliate_url?: string
          created_at?: string
          discount_percent?: number | null
          external_id?: string | null
          free_shipping?: boolean
          id?: string
          original_price?: number | null
          price?: number
          product_id?: string
          store_name?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "offers_product_id_fkey"
            columns: ["product_id"]
            isOneToOne: false
            referencedRelation: "products"
            referencedColumns: ["id"]
          },
        ]
      }
      outbound_click_budget: {
        Row: {
          minute: string
          singleton: boolean
          used: number
        }
        ComputedFields: never
        Insert: {
          minute: string
          singleton?: boolean
          used: number
        }
        Update: {
          minute?: string
          singleton?: boolean
          used?: number
        }
        Relationships: []
      }
      outbound_clicks: {
        Row: {
          article_slug: string | null
          category: string | null
          created_at: string
          device: string
          id: string
          offer_id: string
          page_type: string
          placement: string
          referrer_host: string | null
          seller_name: string | null
          source: string
          store_name: string
          utm_campaign: string | null
          utm_content: string | null
          utm_medium: string | null
          utm_source: string | null
        }
        ComputedFields: never
        Insert: {
          article_slug?: string | null
          category?: string | null
          created_at?: string
          device: string
          id?: string
          offer_id: string
          page_type: string
          placement: string
          referrer_host?: string | null
          seller_name?: string | null
          source: string
          store_name: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
        }
        Update: {
          article_slug?: string | null
          category?: string | null
          created_at?: string
          device?: string
          id?: string
          offer_id?: string
          page_type?: string
          placement?: string
          referrer_host?: string | null
          seller_name?: string | null
          source?: string
          store_name?: string
          utm_campaign?: string | null
          utm_content?: string | null
          utm_medium?: string | null
          utm_source?: string | null
        }
        Relationships: []
      }
      page_editorials: {
        Row: {
          content_md: string
          page_key: string
          page_type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          content_md?: string
          page_key: string
          page_type: string
          updated_at?: string
        }
        Update: {
          content_md?: string
          page_key?: string
          page_type?: string
          updated_at?: string
        }
        Relationships: []
      }
      page_html_cache: {
        Row: {
          html: string
          key: string
          stored_at: string
        }
        ComputedFields: never
        Insert: {
          html: string
          key: string
          stored_at?: string
        }
        Update: {
          html?: string
          key?: string
          stored_at?: string
        }
        Relationships: []
      }
      partner_catalog: {
        Row: {
          last_synced_at: string
          object_id: string
          record: NonNullable<Json>
          source: string
        }
        ComputedFields: never
        Insert: {
          last_synced_at?: string
          object_id: string
          record: NonNullable<Json>
          source: string
        }
        Update: {
          last_synced_at?: string
          object_id?: string
          record?: NonNullable<Json>
          source?: string
        }
        Relationships: []
      }
      partner_coupons: {
        Row: {
          affiliate_url: string
          code: string
          description: string | null
          expires_at: string | null
          id: string
          last_synced_at: string
          logo_url: string | null
          merchant_id: string
          source: string
          starts_at: string | null
          status: string
          store: string
          title: string
        }
        ComputedFields: never
        Insert: {
          affiliate_url: string
          code: string
          description?: string | null
          expires_at?: string | null
          id: string
          last_synced_at?: string
          logo_url?: string | null
          merchant_id: string
          source: string
          starts_at?: string | null
          status?: string
          store: string
          title: string
        }
        Update: {
          affiliate_url?: string
          code?: string
          description?: string | null
          expires_at?: string | null
          id?: string
          last_synced_at?: string
          logo_url?: string | null
          merchant_id?: string
          source?: string
          starts_at?: string | null
          status?: string
          store?: string
          title?: string
        }
        Relationships: []
      }
      partner_stores: {
        Row: {
          description: string
          display_enabled: boolean
          enrollment_status: string
          external_id: string
          group_variants: boolean
          id: string
          images_enabled: boolean
          import_enabled: boolean
          logo_background_color: string | null
          logo_url: string | null
          merchant_name: string
          metadata_origin: NonNullable<Json>
          name: string
          network: string
          notes: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          description?: string
          display_enabled?: boolean
          enrollment_status?: string
          external_id: string
          group_variants?: boolean
          id?: string
          images_enabled?: boolean
          import_enabled?: boolean
          logo_background_color?: string | null
          logo_url?: string | null
          merchant_name?: string
          metadata_origin?: NonNullable<Json>
          name?: string
          network: string
          notes?: string
          updated_at?: string
        }
        Update: {
          description?: string
          display_enabled?: boolean
          enrollment_status?: string
          external_id?: string
          group_variants?: boolean
          id?: string
          images_enabled?: boolean
          import_enabled?: boolean
          logo_background_color?: string | null
          logo_url?: string | null
          merchant_name?: string
          metadata_origin?: NonNullable<Json>
          name?: string
          network?: string
          notes?: string
          updated_at?: string
        }
        Relationships: []
      }
      post_tags: {
        Row: {
          post_id: string
          tag_id: string
        }
        ComputedFields: never
        Insert: {
          post_id: string
          tag_id: string
        }
        Update: {
          post_id?: string
          tag_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "post_tags_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "post_tags_tag_id_fkey"
            columns: ["tag_id"]
            isOneToOne: false
            referencedRelation: "tags"
            referencedColumns: ["id"]
          },
        ]
      }
      posts: {
        Row: {
          atualizado_em: string
          autor_id: string | null
          categoria_id: string | null
          corpo: string
          criado_em: string
          descricao_seo: string
          id: string
          imagem_alt: string
          imagem_credito: string
          imagem_url: string
          publicado_em: string | null
          resumo: string
          slug: string
          status: string
          titulo: string
          titulo_seo: string
          visualizacoes: number
        }
        ComputedFields: never
        Insert: {
          atualizado_em?: string
          autor_id?: string | null
          categoria_id?: string | null
          corpo?: string
          criado_em?: string
          descricao_seo?: string
          id?: string
          imagem_alt?: string
          imagem_credito?: string
          imagem_url?: string
          publicado_em?: string | null
          resumo?: string
          slug: string
          status?: string
          titulo?: string
          titulo_seo?: string
          visualizacoes?: number
        }
        Update: {
          atualizado_em?: string
          autor_id?: string | null
          categoria_id?: string | null
          corpo?: string
          criado_em?: string
          descricao_seo?: string
          id?: string
          imagem_alt?: string
          imagem_credito?: string
          imagem_url?: string
          publicado_em?: string | null
          resumo?: string
          slug?: string
          status?: string
          titulo?: string
          titulo_seo?: string
          visualizacoes?: number
        }
        Relationships: [
          {
            foreignKeyName: "posts_autor_id_fkey"
            columns: ["autor_id"]
            isOneToOne: false
            referencedRelation: "autores"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "posts_categoria_id_fkey"
            columns: ["categoria_id"]
            isOneToOne: false
            referencedRelation: "categorias"
            referencedColumns: ["id"]
          },
        ]
      }
      price_alert_subscribers: {
        Row: {
          consent_at: string | null
          consent_text_version: string | null
          created_at: string
          email: string
          id: string
          source: string
        }
        ComputedFields: never
        Insert: {
          consent_at?: string | null
          consent_text_version?: string | null
          created_at?: string
          email: string
          id?: string
          source?: string
        }
        Update: {
          consent_at?: string | null
          consent_text_version?: string | null
          created_at?: string
          email?: string
          id?: string
          source?: string
        }
        Relationships: []
      }
      price_drops_cache: {
        Row: {
          changed_at: string
          computed_at: string
          current_price: number
          drop_percent: number
          object_id: string
          previous_price: number
          store: string
        }
        ComputedFields: never
        Insert: {
          changed_at: string
          computed_at?: string
          current_price: number
          drop_percent: number
          object_id: string
          previous_price: number
          store: string
        }
        Update: {
          changed_at?: string
          computed_at?: string
          current_price?: number
          drop_percent?: number
          object_id?: string
          previous_price?: number
          store?: string
        }
        Relationships: []
      }
      price_review_items: {
        Row: {
          detected_at: string
          median_price: number | null
          object_id: string
          peer_count: number
          price: number
          reason: string
          reviewed_at: string | null
          reviewed_by: string | null
          source: string | null
          status: string
          store: string | null
          title: string
        }
        ComputedFields: never
        Insert: {
          detected_at?: string
          median_price?: number | null
          object_id: string
          peer_count?: number
          price: number
          reason: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          source?: string | null
          status?: string
          store?: string | null
          title: string
        }
        Update: {
          detected_at?: string
          median_price?: number | null
          object_id?: string
          peer_count?: number
          price?: number
          reason?: string
          reviewed_at?: string | null
          reviewed_by?: string | null
          source?: string | null
          status?: string
          store?: string | null
          title?: string
        }
        Relationships: []
      }
      product_comparison_offers: {
        Row: {
          comparison_key: string | null
          object_id: string
          price: number
          record: NonNullable<Json>
          source: string
          store: string
          updated_at: string
          visible: boolean
        }
        ComputedFields: never
        Insert: {
          comparison_key?: string | null
          object_id: string
          price: number
          record: NonNullable<Json>
          source: string
          store: string
          updated_at?: string
          visible?: boolean
        }
        Update: {
          comparison_key?: string | null
          object_id?: string
          price?: number
          record?: NonNullable<Json>
          source?: string
          store?: string
          updated_at?: string
          visible?: boolean
        }
        Relationships: []
      }
      product_indexing_settings: {
        Row: {
          object_id: string
          permitir_index: boolean
        }
        ComputedFields: never
        Insert: {
          object_id: string
          permitir_index?: boolean
        }
        Update: {
          object_id?: string
          permitir_index?: boolean
        }
        Relationships: []
      }
      product_page_images: {
        Row: {
          checked_at: string
          images: NonNullable<Json>
          object_id: string
          page_url: string
          status: string
          store: string
        }
        ComputedFields: never
        Insert: {
          checked_at?: string
          images?: NonNullable<Json>
          object_id: string
          page_url: string
          status: string
          store: string
        }
        Update: {
          checked_at?: string
          images?: NonNullable<Json>
          object_id?: string
          page_url?: string
          status?: string
          store?: string
        }
        Relationships: []
      }
      product_price_alerts: {
        Row: {
          cancelled_at: string | null
          confirm_token_hash: string | null
          confirmation_requested_at: string | null
          confirmation_sent_at: string | null
          confirmed_at: string | null
          consent_at: string
          consent_text_version: string
          created_at: string
          email: string
          id: string
          last_checked_at: string | null
          last_notified_at: string | null
          last_notified_price: number | null
          notifications_sent: number
          product_id: string
          product_title: string
          reconfirm_requested_at: string | null
          reconfirm_token_hash: string | null
          reference_price: number
          status: string
          store: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          cancelled_at?: string | null
          confirm_token_hash?: string | null
          confirmation_requested_at?: string | null
          confirmation_sent_at?: string | null
          confirmed_at?: string | null
          consent_at: string
          consent_text_version: string
          created_at?: string
          email: string
          id?: string
          last_checked_at?: string | null
          last_notified_at?: string | null
          last_notified_price?: number | null
          notifications_sent?: number
          product_id: string
          product_title: string
          reconfirm_requested_at?: string | null
          reconfirm_token_hash?: string | null
          reference_price: number
          status?: string
          store?: string
          updated_at?: string
        }
        Update: {
          cancelled_at?: string | null
          confirm_token_hash?: string | null
          confirmation_requested_at?: string | null
          confirmation_sent_at?: string | null
          confirmed_at?: string | null
          consent_at?: string
          consent_text_version?: string
          created_at?: string
          email?: string
          id?: string
          last_checked_at?: string | null
          last_notified_at?: string | null
          last_notified_price?: number | null
          notifications_sent?: number
          product_id?: string
          product_title?: string
          reconfirm_requested_at?: string | null
          reconfirm_token_hash?: string | null
          reference_price?: number
          status?: string
          store?: string
          updated_at?: string
        }
        Relationships: []
      }
      product_price_history: {
        Row: {
          id: number
          object_id: string
          observed_at: string
          price: number
          source: string
          store: string
        }
        ComputedFields: never
        Insert: {
          id?: never
          object_id: string
          observed_at?: string
          price: number
          source: string
          store: string
        }
        Update: {
          id?: never
          object_id?: string
          observed_at?: string
          price?: number
          source?: string
          store?: string
        }
        Relationships: []
      }
      product_review_budget: {
        Row: {
          minute: string
          singleton: boolean
          used: number
        }
        ComputedFields: never
        Insert: {
          minute: string
          singleton?: boolean
          used: number
        }
        Update: {
          minute?: string
          singleton?: boolean
          used?: number
        }
        Relationships: []
      }
      product_reviews: {
        Row: {
          approved_at: string | null
          author_name: string
          comment: string | null
          created_at: string
          id: string
          object_id: string
          product_key: string
          product_title: string
          rating: number
          solved: string
          source: string | null
          status: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          author_name: string
          comment?: string | null
          created_at?: string
          id?: string
          object_id: string
          product_key: string
          product_title?: string
          rating: number
          solved: string
          source?: string | null
          status?: string
        }
        Update: {
          approved_at?: string | null
          author_name?: string
          comment?: string | null
          created_at?: string
          id?: string
          object_id?: string
          product_key?: string
          product_title?: string
          rating?: number
          solved?: string
          source?: string | null
          status?: string
        }
        Relationships: []
      }
      products: {
        Row: {
          category: string | null
          created_at: string
          external_id: string
          id: string
          image_url: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          external_id: string
          id?: string
          image_url?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          category?: string | null
          created_at?: string
          external_id?: string
          id?: string
          image_url?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      store_promo_click_budget: {
        Row: {
          minute: string
          singleton: boolean
          used: number
        }
        ComputedFields: never
        Insert: {
          minute: string
          singleton?: boolean
          used: number
        }
        Update: {
          minute?: string
          singleton?: boolean
          used?: number
        }
        Relationships: []
      }
      store_promo_clicks: {
        Row: {
          action: string
          created_at: string
          device: string
          id: string
          placement: string
          store_slug: string
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          device: string
          id?: string
          placement: string
          store_slug: string
        }
        Update: {
          action?: string
          created_at?: string
          device?: string
          id?: string
          placement?: string
          store_slug?: string
        }
        Relationships: []
      }
      tags: {
        Row: {
          id: string
          nome: string
          slug: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          nome: string
          slug: string
        }
        Update: {
          id?: string
          nome?: string
          slug?: string
        }
        Relationships: []
      }
      telegram_link_budget: {
        Row: {
          minute: string
          singleton: boolean
          used: number
        }
        ComputedFields: never
        Insert: {
          minute: string
          singleton?: boolean
          used: number
        }
        Update: {
          minute?: string
          singleton?: boolean
          used?: number
        }
        Relationships: []
      }
      telegram_link_clicks: {
        Row: {
          created_at: string
          device: string
          id: number
          post_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device: string
          id?: never
          post_id: string
        }
        Update: {
          created_at?: string
          device?: string
          id?: never
          post_id?: string
        }
        Relationships: []
      }
      telegram_log: {
        Row: {
          created_at: string
          id: number
          level: string
          message: string
          post_id: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: never
          level: string
          message: string
          post_id?: string | null
        }
        Update: {
          created_at?: string
          id?: never
          level?: string
          message?: string
          post_id?: string | null
        }
        Relationships: []
      }
      telegram_post_visits: {
        Row: {
          created_at: string
          device: string
          id: number
          post_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          device: string
          id?: never
          post_id: string
        }
        Update: {
          created_at?: string
          device?: string
          id?: never
          post_id?: string
        }
        Relationships: []
      }
      telegram_posts: {
        Row: {
          approved_at: string | null
          approved_by: string | null
          attempts: number
          auto_approved: boolean
          blog_post_id: string | null
          brand: string | null
          caption: string
          caption_edited: boolean
          created_at: string
          dedupe_key: string
          deleted_at: string | null
          department: string | null
          details: NonNullable<Json>
          flags: string[]
          id: string
          image_url: string | null
          message_id: number | null
          object_id: string | null
          page_path: string
          percent: number | null
          previous_price: number | null
          price: number | null
          price_seen_at: string
          scheduled_for: string | null
          sending_until: string | null
          sent_at: string | null
          sent_price: number | null
          short_code: string | null
          source: string
          status: string
          status_reason: string | null
          store: string | null
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          approved_at?: string | null
          approved_by?: string | null
          attempts?: number
          auto_approved?: boolean
          blog_post_id?: string | null
          brand?: string | null
          caption: string
          caption_edited?: boolean
          created_at?: string
          dedupe_key: string
          deleted_at?: string | null
          department?: string | null
          details?: NonNullable<Json>
          flags?: string[]
          id?: string
          image_url?: string | null
          message_id?: number | null
          object_id?: string | null
          page_path: string
          percent?: number | null
          previous_price?: number | null
          price?: number | null
          price_seen_at?: string
          scheduled_for?: string | null
          sending_until?: string | null
          sent_at?: string | null
          sent_price?: number | null
          short_code?: string | null
          source: string
          status?: string
          status_reason?: string | null
          store?: string | null
          title: string
          updated_at?: string
        }
        Update: {
          approved_at?: string | null
          approved_by?: string | null
          attempts?: number
          auto_approved?: boolean
          blog_post_id?: string | null
          brand?: string | null
          caption?: string
          caption_edited?: boolean
          created_at?: string
          dedupe_key?: string
          deleted_at?: string | null
          department?: string | null
          details?: NonNullable<Json>
          flags?: string[]
          id?: string
          image_url?: string | null
          message_id?: number | null
          object_id?: string | null
          page_path?: string
          percent?: number | null
          previous_price?: number | null
          price?: number | null
          price_seen_at?: string
          scheduled_for?: string | null
          sending_until?: string | null
          sent_at?: string | null
          sent_price?: number | null
          short_code?: string | null
          source?: string
          status?: string
          status_reason?: string | null
          store?: string | null
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      telegram_settings: {
        Row: {
          auto_send: boolean
          blocked_stores: string[]
          blog_since: string
          cancel_on_price_change: boolean
          drafts_generated_at: string | null
          max_per_day: number
          max_per_department: number
          max_per_store: number
          min_drop_percent: number
          min_interval_minutes: number
          ml_min_cheaper_percent: number
          paused: boolean
          repeat_days: number
          repeat_min_drop_percent: number
          send_lock_until: string | null
          singleton: boolean
          store_discount_min_percent: number
          subscribers: number | null
          subscribers_at: string | null
          updated_at: string
          updated_by: string | null
          window_end_hour: number
          window_start_hour: number
        }
        ComputedFields: never
        Insert: {
          auto_send?: boolean
          blocked_stores?: string[]
          blog_since?: string
          cancel_on_price_change?: boolean
          drafts_generated_at?: string | null
          max_per_day?: number
          max_per_department?: number
          max_per_store?: number
          min_drop_percent?: number
          min_interval_minutes?: number
          ml_min_cheaper_percent?: number
          paused?: boolean
          repeat_days?: number
          repeat_min_drop_percent?: number
          send_lock_until?: string | null
          singleton?: boolean
          store_discount_min_percent?: number
          subscribers?: number | null
          subscribers_at?: string | null
          updated_at?: string
          updated_by?: string | null
          window_end_hour?: number
          window_start_hour?: number
        }
        Update: {
          auto_send?: boolean
          blocked_stores?: string[]
          blog_since?: string
          cancel_on_price_change?: boolean
          drafts_generated_at?: string | null
          max_per_day?: number
          max_per_department?: number
          max_per_store?: number
          min_drop_percent?: number
          min_interval_minutes?: number
          ml_min_cheaper_percent?: number
          paused?: boolean
          repeat_days?: number
          repeat_min_drop_percent?: number
          send_lock_until?: string | null
          singleton?: boolean
          store_discount_min_percent?: number
          subscribers?: number | null
          subscribers_at?: string | null
          updated_at?: string
          updated_by?: string | null
          window_end_hour?: number
          window_start_hour?: number
        }
        Relationships: []
      }
      telegram_visit_budget: {
        Row: {
          minute: string
          singleton: boolean
          used: number
        }
        ComputedFields: never
        Insert: {
          minute: string
          singleton?: boolean
          used: number
        }
        Update: {
          minute?: string
          singleton?: boolean
          used?: number
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          id: string
          role: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          id?: string
          role: string
          user_id: string
        }
        Update: {
          id?: string
          role?: string
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      admin_add_admin: { Args: { _email: string }; Returns: undefined }
      admin_catalog_summary: { Args: Record<PropertyKey, never>; Returns: Json }
      admin_dashboard_metrics: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      admin_list_admins: {
        Args: Record<PropertyKey, never>
        Returns: {
          created_at: string
          email: string
          has_account: boolean
          is_owner: boolean
        }[]
      }
      admin_product_price_alerts: {
        Args: { _limit?: number; _offset?: number }
        Returns: {
          cancelled_at: string
          created_at: string
          email: string
          id: string
          last_notified_at: string
          last_notified_price: number
          notifications_sent: number
          product_id: string
          product_title: string
          reference_price: number
          status: string
          store: string
          total: number
        }[]
      }
      admin_remove_admin: { Args: { _email: string }; Returns: undefined }
      admin_signup_status: { Args: { _email: string }; Returns: string }
      caller_is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      capture_comparison_offer: {
        Args: { _id: string; _record: Json; _source: string }
        Returns: undefined
      }
      catalog_browse: {
        Args: { _after: string; _attrs: string[]; _limit: number; _where: Json }
        Returns: Json
      }
      catalog_filter_sql: { Args: { _n: Json }; Returns: string }
      catalog_group_variants: {
        Args: { _group_key: string; _source: string }
        Returns: {
          last_synced_at: string
          object_id: string
          price: number
          price_review_status: string
          quality_status: string
          site_hidden: string
          size: string
        }[]
      }
      catalog_record_public: { Args: { r: Json }; Returns: boolean }
      catalog_search: { Args: { _req: Json }; Returns: Json }
      catalog_search_multi: {
        Args: { _fresh?: boolean; _requests: Json }
        Returns: Json
      }
      catalog_search_row: {
        Args: { _id: string; _lsa: string; _source: string; r: Json }
        Returns: {
          attr_group_pending: boolean | null
          attributes_version: number | null
          attrs: NonNullable<Json>
          brand: string | null
          category_name: string | null
          department: string | null
          department_type: string | null
          discount_percent: number | null
          dkey: string
          free_shipping: boolean | null
          group_key: string | null
          gtin: string | null
          image_missing: boolean | null
          last_synced_ts: number
          medicine: boolean | null
          model: string | null
          object_id: string
          popularity: number
          price: number | null
          price_review_status: string | null
          product_type: string | null
          quality_status: string | null
          site_hidden: boolean | null
          site_type: string | null
          source: string
          status: string | null
          store: string | null
          taxonomy_version: number | null
        }
        SetofOptions: {
          from: "*"
          to: "catalog_search"
          isOneToOne: true
          isSetofReturn: false
        }
      }
      catalog_size_group_members: {
        Args: { _keys: string[] }
        Returns: {
          group_key: string
          grouped_title: string
          object_id: string
          size: string
          source: string
          status: string
          title: string
        }[]
      }
      claim_awin_merchant_slots: {
        Args: {
          _batch: number
          _import_id: string
          _limit: number
          _merchant: string
          _requested: number
        }
        Returns: number
      }
      claim_facebook_post: {
        Args: { _id: string }
        Returns: {
          attempted_at: string | null
          created_at: string
          error_message: string | null
          facebook_post_id: string | null
          id: string
          image_url: string | null
          link_url: string | null
          published_at: string | null
          scheduled_at: string
          status: string
          text: string
          updated_at: string
        }[]
        SetofOptions: {
          from: "*"
          to: "facebook_posts"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      claim_ml_pilot_products: {
        Args: { _limit: number }
        Returns: {
          catalog_product_id: string
          gtin: string
          last_checked_at: string
          match_status: string
          object_id: string
          our_item_id: string
        }[]
      }
      claim_offer_sync_category: {
        Args: { _category: string; _execution_id: string }
        Returns: boolean
      }
      configure_algolia_sync_job: {
        Args: { _cron_secret: string }
        Returns: number
      }
      count_blog_view: { Args: { _id: string }; Returns: undefined }
      coupon_store_public: {
        Args: { _merchant: string; _source: string; _store: string }
        Returns: boolean
      }
      expire_idle_awin_jobs: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      finish_ml_pilot_product: {
        Args: {
          _catalog_product_id: string
          _error: string
          _match_status: string
          _next_check_at: string
          _object_id: string
          _offers: Json
          _replace: boolean
        }
        Returns: undefined
      }
      ml_pilot_department_stats: {
        Args: Record<PropertyKey, never>
        Returns: {
          department: string
          eligible: number
          gate_green: number
          gate_matched: number
          gate_pending: number
          gate_total: number
          included: number
          measured_matched: number
          measuring: number
          new_today: number
          prospects: number
          with_block: number
        }[]
      }
      ml_pilot_health: { Args: Record<PropertyKey, never>; Returns: Json }
      ml_pilot_include: {
        Args: { _department: string; _limit: number }
        Returns: number
      }
      ml_pilot_public_offers: {
        Args: { _object_id: string }
        Returns: {
          affiliate_url: string
          free_shipping: boolean
          item_id: string
          mercado_lider: string
          official_store: boolean
          price: number
          reputation_level: string
          seller_nickname: string
          seller_sales: number
          verified_at: string
        }[]
      }
      ml_pilot_queue_measure: {
        Args: { _department: string; _gate: boolean; _limit: number }
        Returns: number
      }
      outbound_click_report: { Args: Record<PropertyKey, never>; Returns: Json }
      patch_catalog_grouped_titles: {
        Args: { _updates: Json }
        Returns: number
      }
      patch_catalog_popularity: { Args: { _updates: Json }; Returns: number }
      patch_catalog_price_review: { Args: { _updates: Json }; Returns: number }
      patch_catalog_records: { Args: { _updates: Json }; Returns: number }
      patch_store_display: {
        Args: { _hidden: boolean; _ids: string[]; _network: string }
        Returns: number
      }
      patch_store_groups: {
        Args: { _network: string; _updates: Json }
        Returns: number
      }
      product_click_counts_30d: {
        Args: Record<PropertyKey, never>
        Returns: {
          clicks: number
          offer_id: string
        }[]
      }
      product_indexing_permission: {
        Args: { _object_id: string }
        Returns: boolean
      }
      product_review_key: { Args: { _object_id: string }; Returns: string }
      product_review_stats: {
        Args: { _ids: string[] }
        Returns: {
          average: number
          object_id: string
          total: number
        }[]
      }
      product_reviews_public: { Args: { _object_id: string }; Returns: Json }
      public_partner_stores: {
        Args: Record<PropertyKey, never>
        Returns: {
          description: string
          logo_url: string
          name: string
        }[]
      }
      public_price_parent: { Args: { _id: string }; Returns: boolean }
      recent_price_drops: {
        Args: { _days?: number; _max_percent?: number; _min_percent?: number }
        Returns: {
          changed_at: string
          current_price: number
          drop_percent: number
          object_id: string
          previous_price: number
          store: string
        }[]
      }
      record_outbound_click: { Args: { payload: Json }; Returns: boolean }
      record_real_product_price: {
        Args: {
          _object_id: string
          _price: number
          _source: string
          _store: string
        }
        Returns: boolean
      }
      record_store_promo_click: { Args: { payload: Json }; Returns: boolean }
      record_telegram_visit: {
        Args: { _device: string; _post_id: string }
        Returns: boolean
      }
      refresh_admin_catalog_snapshot: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      refresh_price_drops_cache: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      release_offer_sync_category: {
        Args: { _category: string; _execution_id: string }
        Returns: undefined
      }
      resolve_telegram_link: {
        Args: { _code: string; _device: string }
        Returns: {
          page_path: string
          post_id: string
          source: string
        }[]
      }
      save_awin_feed: {
        Args: {
          _id?: string
          _merchants: Json
          _nome: string
          _secret?: boolean
          _url: string
        }
        Returns: string
      }
      save_awin_feed_internal: {
        Args: {
          _id: string
          _merchants: Json
          _nome: string
          _secret?: boolean
          _url: string
        }
        Returns: string
      }
      save_blog_post: {
        Args: { _post: Json; _tags: string[] }
        Returns: string
      }
      set_awin_quality_mark: {
        Args: { _ids: string[]; _mark: boolean; _reason: string }
        Returns: number
      }
      set_partner_store_import: {
        Args: { _enabled: boolean; _id: string }
        Returns: undefined
      }
      sitemap_price_histories: {
        Args: Record<PropertyKey, never>
        Returns: {
          object_id: string
          points: Json
        }[]
      }
      store_promo_click_report: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      telegram_ml_candidates: {
        Args: { _limit: number; _min_percent: number }
        Returns: {
          cheaper_percent: number
          item_id: string
          mercado_lider: string
          ml_price: number
          object_id: string
          official_store: boolean
          our_price: number
          seller_nickname: string
          verified_at: string
        }[]
      }
      touch_partner_catalog: {
        Args: { _ids: string[]; _synced_at: string }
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
