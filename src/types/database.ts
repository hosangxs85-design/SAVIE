export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type VerificationStatusRow =
  | 'verified'
  | 'partially_verified'
  | 'pending'
  | 'unverified'
  | 'restricted';

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string;
          username: string;
          email: string;
          display_name: string;
          avatar_url: string | null;
          role: 'reader' | 'curator' | 'admin';
          created_at: string;
          updated_at: string;
        };
        Insert: {
          id: string;
          username: string;
          email?: string;
          display_name?: string;
          avatar_url?: string | null;
          role?: 'reader' | 'curator' | 'admin';
        };
        Update: {
          username?: string;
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
          enhanced_display_enabled: boolean;
          display_mode: '2d' | 'shelf3d' | 'showcase3d';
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
          enhanced_display_enabled?: boolean;
          display_mode?: '2d' | 'shelf3d' | 'showcase3d';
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
          enhanced_display_enabled?: boolean;
          display_mode?: '2d' | 'shelf3d' | 'showcase3d';
        };
        Relationships: [];
      };
      works: {
        Row: {
          id: string;
          slug: string;
          title: string;
          original_title: string;
          authors: string[];
          genre: string;
          original_language: string;
          composition_year: string;
          description: string;
          summary: string;
          topics: string[];
          keywords: string[];
          open_library_work_key: string | null;
          default_edition_id: string | null;
          metadata_status: VerificationStatusRow;
          cover_status: VerificationStatusRow;
          edition_status: VerificationStatusRow;
          toc_status: VerificationStatusRow;
          content_status: VerificationStatusRow;
          copyright_status: VerificationStatusRow;
          verification_sources: Json;
          last_verified_at: string | null;
          is_published: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database['public']['Tables']['works']['Row']> & {
          slug: string;
          title: string;
        };
        Update: Partial<Database['public']['Tables']['works']['Row']>;
        Relationships: [];
      };
      editions: {
        Row: {
          id: string;
          work_id: string;
          edition_label: string;
          isbn_10: string;
          isbn_13: string;
          publisher: string;
          published_year: string;
          language: string;
          page_count: number | null;
          dimensions: string;
          front_cover_url: string | null;
          spine_url: string | null;
          back_cover_url: string | null;
          cover_source_url: string | null;
          cover_provider: string;
          data_provider: string;
          data_source_url: string | null;
          cover_verified: boolean;
          verification_status: VerificationStatusRow;
          has_emboss_or_foil: boolean;
          content_format: 'chapters' | 'epub' | 'pdf' | 'html' | 'info_only';
          legal_source_url: string | null;
          gutenberg_id: number | null;
          can_read: boolean;
          can_download: boolean;
          copyright_info: string;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database['public']['Tables']['editions']['Row']> & {
          work_id: string;
        };
        Update: Partial<Database['public']['Tables']['editions']['Row']>;
        Relationships: [];
      };
      book_chapters: {
        Row: {
          id: string;
          work_id: string;
          edition_id: string;
          chapter_order: number;
          part_title: string;
          title: string;
          subsections: Json;
          content: string[];
          html: string | null;
          footnotes: Json;
          page_start: number | null;
          page_end: number | null;
          source_type:
            | 'gutenberg'
            | 'licensed_epub'
            | 'licensed_html'
            | 'licensed_pdf'
            | 'publisher_feed'
            | 'public_domain';
          source_url: string | null;
          is_verified: boolean;
          created_at: string;
          updated_at: string;
        };
        Insert: Partial<Database['public']['Tables']['book_chapters']['Row']> & {
          work_id: string;
          edition_id: string;
          chapter_order: number;
          title: string;
        };
        Update: Partial<Database['public']['Tables']['book_chapters']['Row']>;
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
          cover_source:
            | 'published'
            | 'curated_illustration'
            | 'user_uploaded'
            | 'generated_auxiliary'
            | 'unverified_placeholder';
          copyright_info: string;
          content_format: 'chapters' | 'epub' | 'pdf';
          content_json: Json;
          storage_file_path: string | null;
          can_read: boolean;
          can_download: boolean;
          is_published: boolean;
          topics: string[] | null;
          keywords: string[] | null;
          publish_status: string | null;
          work_id: string | null;
          edition_id: string | null;
          isbn_10: string | null;
          isbn_13: string | null;
          dimensions: string | null;
          cover_source_url: string | null;
          cover_provider: string | null;
          data_source_url: string | null;
          metadata_status: VerificationStatusRow | null;
          cover_status: VerificationStatusRow | null;
          edition_status: VerificationStatusRow | null;
          toc_status: VerificationStatusRow | null;
          content_status: VerificationStatusRow | null;
          copyright_status: VerificationStatusRow | null;
          verification_sources: Json | null;
          last_verified_at: string | null;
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
          cover_source: 'user_uploaded' | 'unverified_placeholder';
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
          cover_source?: 'user_uploaded' | 'unverified_placeholder';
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
          is_favorite: boolean;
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
          is_favorite?: boolean;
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
    Functions: {
      is_username_available: {
        Args: { candidate: string };
        Returns: boolean;
      };
    };
    Enums: Record<string, never>;
  };
}
