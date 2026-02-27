// Auto-generated types for Supabase tables
// Regenera con: npx supabase gen types typescript --project-id <id> > src/types/database.ts

export type Json = string | number | boolean | null | { [key: string]: Json } | Json[]

export type UserRole = 'CLIENT' | 'SALON_OWNER' | 'ADMIN'
export type SubscriptionPlan = 'BASIC' | 'PREMIUM'
export type SubscriptionStatus = 'ACTIVE' | 'CANCELED' | 'EXPIRED' | 'TRIAL' | 'PAST_DUE'
export type BookingStatus = 'PENDING' | 'CONFIRMED' | 'COMPLETED' | 'CANCELED' | 'NO_SHOW'
export type NotificationType =
  | 'BOOKING_CONFIRMED'
  | 'BOOKING_REMINDER'
  | 'BOOKING_CANCELED'
  | 'REVIEW_REQUEST'
  | 'SUBSCRIPTION_EXPIRING'

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: {
          id: string
          email: string
          name: string
          phone: string | null
          avatar_url: string | null
          role: UserRole
          is_active: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id: string
          email: string
          name: string
          phone?: string | null
          avatar_url?: string | null
          role?: UserRole
          is_active?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: Partial<Database['public']['Tables']['profiles']['Insert']>
      }
      salons: {
        Row: {
          id: string
          name: string
          slug: string
          description: string | null
          phone: string
          email: string
          address: string
          city: string
          postal_code: string
          latitude: number
          longitude: number
          cover_image: string | null
          gallery_images: string[]
          working_hours: Json
          is_active: boolean
          average_rating: number
          total_reviews: number
          total_bookings: number
          subscription_plan: SubscriptionPlan
          subscription_status: SubscriptionStatus
          subscription_started_at: string | null
          subscription_ends_at: string | null
          stripe_customer_id: string | null
          stripe_subscription_id: string | null
          owner_id: string
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          name: string
          slug: string
          description?: string | null
          phone: string
          email: string
          address: string
          city: string
          postal_code: string
          latitude: number
          longitude: number
          cover_image?: string | null
          gallery_images?: string[]
          working_hours: Json
          is_active?: boolean
          average_rating?: number
          total_reviews?: number
          total_bookings?: number
          subscription_plan?: SubscriptionPlan
          subscription_status?: SubscriptionStatus
          subscription_started_at?: string | null
          subscription_ends_at?: string | null
          stripe_customer_id?: string | null
          stripe_subscription_id?: string | null
          owner_id: string
          created_at?: string
          updated_at?: string
        }
        Update: Partial<Database['public']['Tables']['salons']['Insert']>
      }
      services: {
        Row: {
          id: string
          salon_id: string
          name: string
          description: string | null
          duration: number
          price: number
          image: string | null
          is_active: boolean
          sort_order: number
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          salon_id: string
          name: string
          description?: string | null
          duration: number
          price: number
          image?: string | null
          is_active?: boolean
          sort_order?: number
          created_at?: string
          updated_at?: string
        }
        Update: Partial<Database['public']['Tables']['services']['Insert']>
      }
      bookings: {
        Row: {
          id: string
          booking_number: string
          client_id: string
          salon_id: string
          service_id: string
          date: string
          status: BookingStatus
          notes: string | null
          total_price: number
          reminder_sent: boolean
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          booking_number: string
          client_id: string
          salon_id: string
          service_id: string
          date: string
          status?: BookingStatus
          notes?: string | null
          total_price: number
          reminder_sent?: boolean
          created_at?: string
          updated_at?: string
        }
        Update: Partial<Database['public']['Tables']['bookings']['Insert']>
      }
      reviews: {
        Row: {
          id: string
          client_id: string
          salon_id: string
          rating: number
          comment: string | null
          response: string | null
          created_at: string
          updated_at: string
        }
        Insert: {
          id?: string
          client_id: string
          salon_id: string
          rating: number
          comment?: string | null
          response?: string | null
          created_at?: string
          updated_at?: string
        }
        Update: Partial<Database['public']['Tables']['reviews']['Insert']>
      }
      closed_dates: {
        Row: {
          id: string
          salon_id: string
          date: string
          reason: string | null
          created_at: string
        }
        Insert: {
          id?: string
          salon_id: string
          date: string
          reason?: string | null
          created_at?: string
        }
        Update: Partial<Database['public']['Tables']['closed_dates']['Insert']>
      }
      favorites: {
        Row: {
          id: string
          user_id: string
          salon_id: string
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          salon_id: string
          created_at?: string
        }
        Update: Partial<Database['public']['Tables']['favorites']['Insert']>
      }
      notifications: {
        Row: {
          id: string
          user_id: string
          type: NotificationType
          title: string
          message: string
          data: Json | null
          is_read: boolean
          created_at: string
        }
        Insert: {
          id?: string
          user_id: string
          type: NotificationType
          title: string
          message: string
          data?: Json | null
          is_read?: boolean
          created_at?: string
        }
        Update: Partial<Database['public']['Tables']['notifications']['Insert']>
      }
    }
    Functions: {
      get_salon_availability: {
        Args: { p_salon_id: string; p_date: string; p_duration: number }
        Returns: { slot_time: string }[]
      }
      search_salons_near: {
        Args: {
          p_lat: number
          p_lng: number
          p_radius_km: number
          p_city?: string
          p_min_rating?: number
        }
        Returns: (Database['public']['Tables']['salons']['Row'] & {
          distance_km: number
        })[]
      }
    }
  }
}
