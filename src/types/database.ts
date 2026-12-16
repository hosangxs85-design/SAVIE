export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          email: string;
          display_name: string;
          avatar_url: string | null;
          role: 'reader' | 'curator' | 'admin';
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          email?: string;
          display_name?: string;
          avatar_url?: string | null;
          role?: 'reader' | 'curator' | 'admin';
        };
        Update: {
          email?: string;
          display_name?: string;
          avatar_url?: string | null;
        };
        Relationships: [];
      };
      user_preferences: {
        Row: {
          user_id: string;
          theme_mode: 'light' | 'paper' | 'dark';
          reader_space_bg: 'savie-navy' | 'studio-blue' | 'warm-library' | 'night-ink';
          reader_paper_bg: 'ivory' | 'white' | 'sepia' | 'charcoal';
          reader_font_size: number;
          reader_font_family: 'lora' | 'fraunces' | 'sans';
          reader_line_height: number;
          reader_spread_mode: 'auto' | 'single' | 'spread';
          page_flip_animation: boolean;
          reduce_motion: boolean;
          effects_quality: 'lite' | 'standard' | 'high';
          updated_at: string;
        };
        Insert: {
          user_id: string;
          theme_mode?: 'light' | 'paper' | 'dark';
          reader_space_bg?: 'savie-navy' | 'studio-blue' | 'warm-library' | 'night-ink';
          reader_paper_bg?: 'ivory' | 'white' | 'sepia' | 'charcoal';
          reader_font_size?: number;
          reader_font_family?: 'lora' | 'fraunces' | 'sans';
          reader_line_height?: number;
          reader_spread_mode?: 'auto' | 'single' | 'spread';
          page_flip_animation?: boolean;
          reduce_motion?: boolean;
          effects_quality?: 'lite' | 'standard' | 'high';
        };
        Update: {
          theme_mode?: 'light' | 'paper' | 'dark';
          reader_space_bg?: 'savie-navy' | 'studio-blue' | 'warm-library' | 'night-ink';
          reader_paper_bg?: 'ivory' | 'white' | 'sepia' | 'charcoal';
          reader_font_size?: number;
          reader_font_family?: 'lora' | 'fraunces' | 'sans';
          reader_line_height?: number;
          reader_spread_mode?: 'auto' | 'single' | 'spread';
          page_flip_animation?: boolean;
          reduce_motion?: boolean;
          effects_quality?: 'lite' | 'standard' | 'high';
        };
        Relationships: [];
      };
      books: {
        Row: {
          id: string;
          slug: string;
          title: string;
          subtitle: string;
          author: string;
          genre: string;
          publisher: string;
          published_year: string;
          synopsis: string;
          language: string;
          page_count: number;
          thickness_mm: number;
          primary_color: string;
          secondary_color: string;
          paper_edge_color: string;
          cover_material: 'linen' | 'matte-paper' | 'leather' | 'glossy';
          front_cover_url: string | null;
          spine_url: string | null;
          back_cover_url: string | null;
          cover_source: 'published' | 'curated_illustration' | 'user_uploaded' | 'generated_auxiliary';
          copyright_info: string;
          content_format: 'chapters' | 'epub' | 'pdf';
          content_json: Json;
          storage_file_path: string | null;
          can_read: boolean;
          can_download: boolean;
          is_published: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database['public']['Tables']['books']['Row']> & {
          slug: string;
          title: string;
          author: string;
        };
        Update: Partial<Database['public']['Tables']['books']['Row']>;
        Relationships: [];
      };
      personal_books: {
        Row: {
          id: string;
          owner_id: string;
          title: string;
          author: string;
          genre: string;
          publisher: string;
          published_year: string;
          description: string;
          language: string;
          format: 'pdf' | 'epub';
          file_size_bytes: number;
          page_count: number;
          thickness_mm: number;
          primary_color: string;
          secondary_color: string;
          paper_edge_color: string;
          cover_material: 'linen' | 'matte-paper' | 'leather' | 'glossy';
          storage_path: string;
          cover_storage_path: string | null;
          spine_storage_path: string | null;
          back_storage_path: string | null;
          cover_source: 'user_uploaded' | 'generated_auxiliary';
          copyright_info: string;
          visibility: 'private';
          share_enabled: boolean;
          can_read: boolean;
          can_download: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id?: string;
          owner_id: string;
          title: string;
          author?: string;
          genre?: string;
          publisher?: string;
          published_year?: string;
          description?: string;
          language?: string;
          format: 'pdf' | 'epub';
          file_size_bytes: number;
          page_count?: number;
          thickness_mm?: number;
          primary_color?: string;
          secondary_color?: string;
          paper_edge_color?: string;
          cover_material?: 'linen' | 'matte-paper' | 'leather' | 'glossy';
          storage_path: string;
          cover_storage_path?: string | null;
          spine_storage_path?: string | null;
          back_storage_path?: string | null;
          cover_source?: 'user_uploaded' | 'generated_auxiliary';
          copyright_info?: string;
          visibility?: 'private';
          share_enabled?: boolean;
          can_read?: boolean;
          can_download?: boolean;
        };
        Update: Partial<Database['public']['Tables']['personal_books']['Insert']>;
        Relationships: [];
      };
      reading_progress: {
        Row: {
          id: string;
          user_id: string;
          book_key: string;
          book_title: string;
          book_author: string;
          book_id: string | null;
          personal_book_id: string | null;
          status: 'none' | 'want' | 'reading' | 'done';
          rating: number;
          current_page: number;
          total_pages: number;
          locator: string | null;
          progress_percent: number;
          last_read_at: string;
          updated_at: string;
        };
        Insert: {
          user_id: string;
          book_key: string;
          book_title?: string;
          book_author?: string;
          book_id?: string | null;
          personal_book_id?: string | null;
          status?: 'none' | 'want' | 'reading' | 'done';
          rating?: number;
          current_page?: number;
          total_pages?: number;
          locator?: string | null;
          progress_percent?: number;
          last_read_at?: string;
        };
        Update: Partial<Database['public']['Tables']['reading_progress']['Insert']>;
        Relationships: [];
      };
      bookmarks: {
        Row: {
          id: string;
          user_id: string;
          book_key: string;
          page_number: number;
          chapter_idx: number;
          note: string;
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          book_key: string;
          page_number: number;
          chapter_idx?: number;
          note?: string;
        };
        Update: Partial<Database['public']['Tables']['bookmarks']['Insert']>;
        Relationships: [];
      };
      highlights: {
        Row: {
          id: string;
          user_id: string;
          book_key: string;
          page_number: number;
          chapter_idx: number;
          selected_text: string;
          color: 'amber' | 'sky' | 'rose' | 'mint';
          created_at: string;
        };
        Insert: {
          id?: string;
          user_id: string;
          book_key: string;
          page_number: number;
          chapter_idx?: number;
          selected_text: string;
          color?: 'amber' | 'sky' | 'rose' | 'mint';
        };
        Update: Partial<Database['public']['Tables']['highlights']['Insert']>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: Record<string, never>;
    Enums: Record<string, never>;
  };
}
