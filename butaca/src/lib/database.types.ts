
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "graphql_public": {
          Tables: {
            [_ in never]: never
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "graphql":
{ Args: { "extensions"?: Json,"operationName"?: string,"query"?: string,"variables"?: Json }; Returns: Json
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        },"public": {
          Tables: {
            "award_bodies": {
                  Row: {
                    "country": string | null,"id": number,"name": string,"short_name": string,"slug": string,"sort": number,"website": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "country"?: string | null,"id"?: never,"name": string,"short_name": string,"slug": string,"sort"?: number,"website"?: string | null
                  }
                  Update: {
                    "country"?: string | null,"id"?: never,"name"?: string,"short_name"?: string,"slug"?: string,"sort"?: number,"website"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"award_categories": {
                  Row: {
                    "body_id": number,"id": number,"name": string,"wikidata_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "body_id": number,"id"?: never,"name": string,"wikidata_id"?: string | null
                  }
                  Update: {
                    "body_id"?: number,"id"?: never,"name"?: string,"wikidata_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "award_categories_body_id_fkey"
      columns: ["body_id"]
isOneToOne: false
      referencedRelation: "award_bodies"
      referencedColumns: ["id"]
    }
                  ]
                },"award_nominations": {
                  Row: {
                    "body_id": number,"category_id": number,"created_at": string,"id": number,"movie_id": number,"nominees": string | null,"result": Database["public"]['Enums']["award_result"],"retrieved_at": string,"source": string,"source_ref": string | null,"source_url": string,"year": number
                  }
                  ComputedFields: never
                  Insert: {
                    "body_id": number,"category_id": number,"created_at"?: string,"id"?: never,"movie_id": number,"nominees"?: string | null,"result": Database["public"]['Enums']["award_result"],"retrieved_at"?: string,"source": string,"source_ref"?: string | null,"source_url": string,"year": number
                  }
                  Update: {
                    "body_id"?: number,"category_id"?: number,"created_at"?: string,"id"?: never,"movie_id"?: number,"nominees"?: string | null,"result"?: Database["public"]['Enums']["award_result"],"retrieved_at"?: string,"source"?: string,"source_ref"?: string | null,"source_url"?: string,"year"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "award_nominations_body_id_fkey"
      columns: ["body_id"]
isOneToOne: false
      referencedRelation: "award_bodies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "award_nominations_category_id_fkey"
      columns: ["category_id"]
isOneToOne: false
      referencedRelation: "award_categories"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "award_nominations_movie_id_fkey"
      columns: ["movie_id"]
isOneToOne: false
      referencedRelation: "movies"
      referencedColumns: ["id"]
    }
                  ]
                },"cinema_review_scores": {
                  Row: {
                    "category_key": string,"review_id": number,"scope": string,"score": number
                  }
                  ComputedFields: never
                  Insert: {
                    "category_key": string,"review_id": number,"scope"?: string,"score": number
                  }
                  Update: {
                    "category_key"?: string,"review_id"?: number,"scope"?: string,"score"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "cinema_review_scores_category_key_scope_fkey"
      columns: ["category_key","scope"]
isOneToOne: false
      referencedRelation: "rating_categories"
      referencedColumns: ["key","scope"]
    },{
      foreignKeyName: "cinema_review_scores_review_id_fkey"
      columns: ["review_id"]
isOneToOne: false
      referencedRelation: "cinema_reviews"
      referencedColumns: ["id"]
    }
                  ]
                },"cinema_reviews": {
                  Row: {
                    "body": string | null,"cinema_id": number,"created_at": string,"id": number,"kind": Database["public"]['Enums']["cinema_review_kind"],"movie_id": number | null,"overall": number,"projection_format": string | null,"screen_id": number | null,"status": Database["public"]['Enums']["content_status"],"title": string | null,"updated_at": string,"user_id": string,"visit_date": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "body"?: string | null,"cinema_id": number,"created_at"?: string,"id"?: never,"kind": Database["public"]['Enums']["cinema_review_kind"],"movie_id"?: number | null,"overall": number,"projection_format"?: string | null,"screen_id"?: number | null,"status"?: Database["public"]['Enums']["content_status"],"title"?: string | null,"updated_at"?: string,"user_id": string,"visit_date"?: string | null
                  }
                  Update: {
                    "body"?: string | null,"cinema_id"?: number,"created_at"?: string,"id"?: never,"kind"?: Database["public"]['Enums']["cinema_review_kind"],"movie_id"?: number | null,"overall"?: number,"projection_format"?: string | null,"screen_id"?: number | null,"status"?: Database["public"]['Enums']["content_status"],"title"?: string | null,"updated_at"?: string,"user_id"?: string,"visit_date"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "cinema_reviews_cinema_id_fkey"
      columns: ["cinema_id"]
isOneToOne: false
      referencedRelation: "cinema_rating_stats"
      referencedColumns: ["cinema_id"]
    },{
      foreignKeyName: "cinema_reviews_cinema_id_fkey"
      columns: ["cinema_id"]
isOneToOne: false
      referencedRelation: "cinemas"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cinema_reviews_cinema_id_screen_id_fkey"
      columns: ["cinema_id","screen_id"]
isOneToOne: false
      referencedRelation: "cinema_screen_stats"
      referencedColumns: ["cinema_id","screen_id"]
    },{
      foreignKeyName: "cinema_reviews_cinema_id_screen_id_fkey"
      columns: ["cinema_id","screen_id"]
isOneToOne: false
      referencedRelation: "cinema_screens"
      referencedColumns: ["cinema_id","id"]
    },{
      foreignKeyName: "cinema_reviews_movie_id_fkey"
      columns: ["movie_id"]
isOneToOne: false
      referencedRelation: "movies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "cinema_reviews_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"cinema_screens": {
                  Row: {
                    "accessibility_notes": string | null,"cinema_id": number,"id": number,"name": string,"seats": number | null,"technologies": (string)[]
                  }
                  ComputedFields: never
                  Insert: {
                    "accessibility_notes"?: string | null,"cinema_id": number,"id"?: never,"name": string,"seats"?: number | null,"technologies"?: (string)[]
                  }
                  Update: {
                    "accessibility_notes"?: string | null,"cinema_id"?: number,"id"?: never,"name"?: string,"seats"?: number | null,"technologies"?: (string)[]
                  }
                  Relationships: [
                    {
      foreignKeyName: "cinema_screens_cinema_id_fkey"
      columns: ["cinema_id"]
isOneToOne: false
      referencedRelation: "cinema_rating_stats"
      referencedColumns: ["cinema_id"]
    },{
      foreignKeyName: "cinema_screens_cinema_id_fkey"
      columns: ["cinema_id"]
isOneToOne: false
      referencedRelation: "cinemas"
      referencedColumns: ["id"]
    }
                  ]
                },"cinemas": {
                  Row: {
                    "accessibility": (string)[],"address": string | null,"chain": string | null,"city": string,"country_code": string,"created_at": string,"created_by": string | null,"id": number,"is_demo": boolean,"latitude": number | null,"longitude": number | null,"name": string,"phone": string | null,"photos": NonNullable<Json>,"postal_code": string | null,"province": string | null,"screens_count": number | null,"services": (string)[],"slug": string,"source": string,"source_ref": string | null,"source_url": string | null,"technologies": (string)[],"updated_at": string,"verified_at": string | null,"website": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "accessibility"?: (string)[],"address"?: string | null,"chain"?: string | null,"city": string,"country_code"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: never,"is_demo"?: boolean,"latitude"?: number | null,"longitude"?: number | null,"name": string,"phone"?: string | null,"photos"?: NonNullable<Json>,"postal_code"?: string | null,"province"?: string | null,"screens_count"?: number | null,"services"?: (string)[],"slug": string,"source"?: string,"source_ref"?: string | null,"source_url"?: string | null,"technologies"?: (string)[],"updated_at"?: string,"verified_at"?: string | null,"website"?: string | null
                  }
                  Update: {
                    "accessibility"?: (string)[],"address"?: string | null,"chain"?: string | null,"city"?: string,"country_code"?: string,"created_at"?: string,"created_by"?: string | null,"id"?: never,"is_demo"?: boolean,"latitude"?: number | null,"longitude"?: number | null,"name"?: string,"phone"?: string | null,"photos"?: NonNullable<Json>,"postal_code"?: string | null,"province"?: string | null,"screens_count"?: number | null,"services"?: (string)[],"slug"?: string,"source"?: string,"source_ref"?: string | null,"source_url"?: string | null,"technologies"?: (string)[],"updated_at"?: string,"verified_at"?: string | null,"website"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "cinemas_created_by_fkey"
      columns: ["created_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"follows": {
                  Row: {
                    "created_at": string,"follower_id": string,"following_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"follower_id": string,"following_id": string
                  }
                  Update: {
                    "created_at"?: string,"follower_id"?: string,"following_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "follows_follower_id_fkey"
      columns: ["follower_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "follows_following_id_fkey"
      columns: ["following_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"genres": {
                  Row: {
                    "id": number,"name": string,"slug": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id": number,"name": string,"slug": string
                  }
                  Update: {
                    "id"?: number,"name"?: string,"slug"?: string
                  }
                  Relationships: [
                    
                  ]
                },"list_items": {
                  Row: {
                    "added_at": string,"list_id": number,"movie_id": number,"note": string | null,"position": number
                  }
                  ComputedFields: never
                  Insert: {
                    "added_at"?: string,"list_id": number,"movie_id": number,"note"?: string | null,"position"?: number
                  }
                  Update: {
                    "added_at"?: string,"list_id"?: number,"movie_id"?: number,"note"?: string | null,"position"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "list_items_list_id_fkey"
      columns: ["list_id"]
isOneToOne: false
      referencedRelation: "lists"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "list_items_movie_id_fkey"
      columns: ["movie_id"]
isOneToOne: false
      referencedRelation: "movies"
      referencedColumns: ["id"]
    }
                  ]
                },"lists": {
                  Row: {
                    "created_at": string,"description": string | null,"id": number,"is_public": boolean,"is_ranked": boolean,"title": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"description"?: string | null,"id"?: never,"is_public"?: boolean,"is_ranked"?: boolean,"title": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"description"?: string | null,"id"?: never,"is_public"?: boolean,"is_ranked"?: boolean,"title"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "lists_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"moderation_log": {
                  Row: {
                    "action": string,"created_at": string,"id": number,"moderator_id": string | null,"note": string | null,"target_id": string,"target_type": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"created_at"?: string,"id"?: never,"moderator_id"?: string | null,"note"?: string | null,"target_id": string,"target_type": string
                  }
                  Update: {
                    "action"?: string,"created_at"?: string,"id"?: never,"moderator_id"?: string | null,"note"?: string | null,"target_id"?: string,"target_type"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "moderation_log_moderator_id_fkey"
      columns: ["moderator_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"movie_credits": {
                  Row: {
                    "character": string | null,"department": string | null,"id": number,"job": string,"kind": Database["public"]['Enums']["credit_kind"],"movie_id": number,"ord": number,"person_id": number
                  }
                  ComputedFields: never
                  Insert: {
                    "character"?: string | null,"department"?: string | null,"id"?: never,"job"?: string,"kind": Database["public"]['Enums']["credit_kind"],"movie_id": number,"ord"?: number,"person_id": number
                  }
                  Update: {
                    "character"?: string | null,"department"?: string | null,"id"?: never,"job"?: string,"kind"?: Database["public"]['Enums']["credit_kind"],"movie_id"?: number,"ord"?: number,"person_id"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "movie_credits_movie_id_fkey"
      columns: ["movie_id"]
isOneToOne: false
      referencedRelation: "movies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "movie_credits_person_id_fkey"
      columns: ["person_id"]
isOneToOne: false
      referencedRelation: "people"
      referencedColumns: ["id"]
    }
                  ]
                },"movie_genres": {
                  Row: {
                    "genre_id": number,"movie_id": number
                  }
                  ComputedFields: never
                  Insert: {
                    "genre_id": number,"movie_id": number
                  }
                  Update: {
                    "genre_id"?: number,"movie_id"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "movie_genres_genre_id_fkey"
      columns: ["genre_id"]
isOneToOne: false
      referencedRelation: "genres"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "movie_genres_movie_id_fkey"
      columns: ["movie_id"]
isOneToOne: false
      referencedRelation: "movies"
      referencedColumns: ["id"]
    }
                  ]
                },"movie_list_entries": {
                  Row: {
                    "kind": Database["public"]['Enums']["movie_list_kind"],"movie_id": number,"position": number,"region": string,"synced_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "kind": Database["public"]['Enums']["movie_list_kind"],"movie_id": number,"position": number,"region"?: string,"synced_at"?: string
                  }
                  Update: {
                    "kind"?: Database["public"]['Enums']["movie_list_kind"],"movie_id"?: number,"position"?: number,"region"?: string,"synced_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "movie_list_entries_movie_id_fkey"
      columns: ["movie_id"]
isOneToOne: false
      referencedRelation: "movies"
      referencedColumns: ["id"]
    }
                  ]
                },"movie_rating_scores": {
                  Row: {
                    "category_key": string,"rating_id": number,"scope": string,"score": number
                  }
                  ComputedFields: never
                  Insert: {
                    "category_key": string,"rating_id": number,"scope"?: string,"score": number
                  }
                  Update: {
                    "category_key"?: string,"rating_id"?: number,"scope"?: string,"score"?: number
                  }
                  Relationships: [
                    {
      foreignKeyName: "movie_rating_scores_category_key_scope_fkey"
      columns: ["category_key","scope"]
isOneToOne: false
      referencedRelation: "rating_categories"
      referencedColumns: ["key","scope"]
    },{
      foreignKeyName: "movie_rating_scores_rating_id_fkey"
      columns: ["rating_id"]
isOneToOne: false
      referencedRelation: "movie_ratings"
      referencedColumns: ["id"]
    }
                  ]
                },"movie_ratings": {
                  Row: {
                    "best_aspect": string | null,"created_at": string,"id": number,"improve_aspect": string | null,"is_flagged": boolean,"length_fit": string | null,"liked": boolean | null,"movie_id": number,"overall": number,"updated_at": string,"user_id": string,"watched_on": string | null,"worth_cinema": boolean | null,"would_recommend": boolean | null,"would_rewatch": boolean | null
                  }
                  ComputedFields: never
                  Insert: {
                    "best_aspect"?: string | null,"created_at"?: string,"id"?: never,"improve_aspect"?: string | null,"is_flagged"?: boolean,"length_fit"?: string | null,"liked"?: boolean | null,"movie_id": number,"overall": number,"updated_at"?: string,"user_id": string,"watched_on"?: string | null,"worth_cinema"?: boolean | null,"would_recommend"?: boolean | null,"would_rewatch"?: boolean | null
                  }
                  Update: {
                    "best_aspect"?: string | null,"created_at"?: string,"id"?: never,"improve_aspect"?: string | null,"is_flagged"?: boolean,"length_fit"?: string | null,"liked"?: boolean | null,"movie_id"?: number,"overall"?: number,"updated_at"?: string,"user_id"?: string,"watched_on"?: string | null,"worth_cinema"?: boolean | null,"would_recommend"?: boolean | null,"would_rewatch"?: boolean | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "movie_ratings_movie_id_fkey"
      columns: ["movie_id"]
isOneToOne: false
      referencedRelation: "movies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "movie_ratings_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"movies": {
                  Row: {
                    "awards_synced_at": string | null,"backdrop_path": string | null,"certification_es": string | null,"created_at": string,"details_synced_at": string | null,"id": number,"imdb_id": string | null,"is_demo": boolean,"origin_countries": (string)[],"original_language": string | null,"original_title": string,"overview": string | null,"poster_path": string | null,"production_companies": NonNullable<Json>,"release_date": string | null,"release_date_es": string | null,"runtime": number | null,"source": string,"spoken_languages": (string)[],"tagline": string | null,"title": string,"tmdb_id": number | null,"tmdb_popularity": number | null,"tmdb_vote_average": number | null,"tmdb_vote_count": number | null,"trailer_key": string | null,"trailer_site": string | null,"updated_at": string,"wikidata_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "awards_synced_at"?: string | null,"backdrop_path"?: string | null,"certification_es"?: string | null,"created_at"?: string,"details_synced_at"?: string | null,"id"?: never,"imdb_id"?: string | null,"is_demo"?: boolean,"origin_countries"?: (string)[],"original_language"?: string | null,"original_title": string,"overview"?: string | null,"poster_path"?: string | null,"production_companies"?: NonNullable<Json>,"release_date"?: string | null,"release_date_es"?: string | null,"runtime"?: number | null,"source"?: string,"spoken_languages"?: (string)[],"tagline"?: string | null,"title": string,"tmdb_id"?: number | null,"tmdb_popularity"?: number | null,"tmdb_vote_average"?: number | null,"tmdb_vote_count"?: number | null,"trailer_key"?: string | null,"trailer_site"?: string | null,"updated_at"?: string,"wikidata_id"?: string | null
                  }
                  Update: {
                    "awards_synced_at"?: string | null,"backdrop_path"?: string | null,"certification_es"?: string | null,"created_at"?: string,"details_synced_at"?: string | null,"id"?: never,"imdb_id"?: string | null,"is_demo"?: boolean,"origin_countries"?: (string)[],"original_language"?: string | null,"original_title"?: string,"overview"?: string | null,"poster_path"?: string | null,"production_companies"?: NonNullable<Json>,"release_date"?: string | null,"release_date_es"?: string | null,"runtime"?: number | null,"source"?: string,"spoken_languages"?: (string)[],"tagline"?: string | null,"title"?: string,"tmdb_id"?: number | null,"tmdb_popularity"?: number | null,"tmdb_vote_average"?: number | null,"tmdb_vote_count"?: number | null,"trailer_key"?: string | null,"trailer_site"?: string | null,"updated_at"?: string,"wikidata_id"?: string | null
                  }
                  Relationships: [
                    
                  ]
                },"notifications": {
                  Row: {
                    "actor_id": string | null,"comment_id": number | null,"created_at": string,"id": number,"message": string | null,"read_at": string | null,"review_id": number | null,"type": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actor_id"?: string | null,"comment_id"?: number | null,"created_at"?: string,"id"?: never,"message"?: string | null,"read_at"?: string | null,"review_id"?: number | null,"type": string,"user_id": string
                  }
                  Update: {
                    "actor_id"?: string | null,"comment_id"?: number | null,"created_at"?: string,"id"?: never,"message"?: string | null,"read_at"?: string | null,"review_id"?: number | null,"type"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notifications_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_comment_id_fkey"
      columns: ["comment_id"]
isOneToOne: false
      referencedRelation: "review_comments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_review_id_fkey"
      columns: ["review_id"]
isOneToOne: false
      referencedRelation: "review_feed"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_review_id_fkey"
      columns: ["review_id"]
isOneToOne: false
      referencedRelation: "reviews"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notifications_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"people": {
                  Row: {
                    "id": number,"known_for_department": string | null,"name": string,"profile_path": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "id": number,"known_for_department"?: string | null,"name": string,"profile_path"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "id"?: number,"known_for_department"?: string | null,"name"?: string,"profile_path"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"profiles": {
                  Row: {
                    "avatar_url": string | null,"bio": string | null,"city": string | null,"created_at": string,"display_name": string | null,"id": string,"is_suspended": boolean,"role": Database["public"]['Enums']["user_role"],"updated_at": string,"username": string
                  }
                  ComputedFields: never
                  Insert: {
                    "avatar_url"?: string | null,"bio"?: string | null,"city"?: string | null,"created_at"?: string,"display_name"?: string | null,"id": string,"is_suspended"?: boolean,"role"?: Database["public"]['Enums']["user_role"],"updated_at"?: string,"username": string
                  }
                  Update: {
                    "avatar_url"?: string | null,"bio"?: string | null,"city"?: string | null,"created_at"?: string,"display_name"?: string | null,"id"?: string,"is_suspended"?: boolean,"role"?: Database["public"]['Enums']["user_role"],"updated_at"?: string,"username"?: string
                  }
                  Relationships: [
                    
                  ]
                },"rating_categories": {
                  Row: {
                    "description": string | null,"is_active": boolean,"key": string,"label": string,"scope": string,"sort": number
                  }
                  ComputedFields: never
                  Insert: {
                    "description"?: string | null,"is_active"?: boolean,"key": string,"label": string,"scope": string,"sort"?: number
                  }
                  Update: {
                    "description"?: string | null,"is_active"?: boolean,"key"?: string,"label"?: string,"scope"?: string,"sort"?: number
                  }
                  Relationships: [
                    
                  ]
                },"reports": {
                  Row: {
                    "created_at": string,"details": string | null,"id": number,"reason": string,"reporter_id": string,"resolution_note": string | null,"resolved_at": string | null,"resolved_by": string | null,"status": Database["public"]['Enums']["report_status"],"target_id": string,"target_type": Database["public"]['Enums']["report_target"]
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"details"?: string | null,"id"?: never,"reason": string,"reporter_id"?: string,"resolution_note"?: string | null,"resolved_at"?: string | null,"resolved_by"?: string | null,"status"?: Database["public"]['Enums']["report_status"],"target_id": string,"target_type": Database["public"]['Enums']["report_target"]
                  }
                  Update: {
                    "created_at"?: string,"details"?: string | null,"id"?: never,"reason"?: string,"reporter_id"?: string,"resolution_note"?: string | null,"resolved_at"?: string | null,"resolved_by"?: string | null,"status"?: Database["public"]['Enums']["report_status"],"target_id"?: string,"target_type"?: Database["public"]['Enums']["report_target"]
                  }
                  Relationships: [
                    {
      foreignKeyName: "reports_reporter_id_fkey"
      columns: ["reporter_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reports_resolved_by_fkey"
      columns: ["resolved_by"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"review_comments": {
                  Row: {
                    "body": string,"created_at": string,"id": number,"review_id": number,"status": Database["public"]['Enums']["content_status"],"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"created_at"?: string,"id"?: never,"review_id": number,"status"?: Database["public"]['Enums']["content_status"],"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "body"?: string,"created_at"?: string,"id"?: never,"review_id"?: number,"status"?: Database["public"]['Enums']["content_status"],"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "review_comments_review_id_fkey"
      columns: ["review_id"]
isOneToOne: false
      referencedRelation: "review_feed"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "review_comments_review_id_fkey"
      columns: ["review_id"]
isOneToOne: false
      referencedRelation: "reviews"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "review_comments_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"review_votes": {
                  Row: {
                    "created_at": string,"is_helpful": boolean,"review_id": number,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"is_helpful"?: boolean,"review_id": number,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"is_helpful"?: boolean,"review_id"?: number,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "review_votes_review_id_fkey"
      columns: ["review_id"]
isOneToOne: false
      referencedRelation: "review_feed"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "review_votes_review_id_fkey"
      columns: ["review_id"]
isOneToOne: false
      referencedRelation: "reviews"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "review_votes_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"reviews": {
                  Row: {
                    "body": string,"comment_count": number,"created_at": string,"has_spoilers": boolean,"helpful_count": number,"id": number,"movie_id": number,"not_helpful_count": number,"status": Database["public"]['Enums']["content_status"],"title": string,"updated_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "body": string,"comment_count"?: number,"created_at"?: string,"has_spoilers"?: boolean,"helpful_count"?: number,"id"?: never,"movie_id": number,"not_helpful_count"?: number,"status"?: Database["public"]['Enums']["content_status"],"title": string,"updated_at"?: string,"user_id": string
                  }
                  Update: {
                    "body"?: string,"comment_count"?: number,"created_at"?: string,"has_spoilers"?: boolean,"helpful_count"?: number,"id"?: never,"movie_id"?: number,"not_helpful_count"?: number,"status"?: Database["public"]['Enums']["content_status"],"title"?: string,"updated_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "reviews_movie_id_fkey"
      columns: ["movie_id"]
isOneToOne: false
      referencedRelation: "movies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reviews_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                },"sync_runs": {
                  Row: {
                    "details": NonNullable<Json>,"error_message": string | null,"finished_at": string | null,"id": number,"items_processed": number,"job": string,"provider": string,"started_at": string,"status": string
                  }
                  ComputedFields: never
                  Insert: {
                    "details"?: NonNullable<Json>,"error_message"?: string | null,"finished_at"?: string | null,"id"?: never,"items_processed"?: number,"job": string,"provider": string,"started_at"?: string,"status"?: string
                  }
                  Update: {
                    "details"?: NonNullable<Json>,"error_message"?: string | null,"finished_at"?: string | null,"id"?: never,"items_processed"?: number,"job"?: string,"provider"?: string,"started_at"?: string,"status"?: string
                  }
                  Relationships: [
                    
                  ]
                },"user_movies": {
                  Row: {
                    "created_at": string,"favorite": boolean,"movie_id": number,"updated_at": string,"user_id": string,"watched": boolean,"watched_at": string | null,"watchlist": boolean
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"favorite"?: boolean,"movie_id": number,"updated_at"?: string,"user_id": string,"watched"?: boolean,"watched_at"?: string | null,"watchlist"?: boolean
                  }
                  Update: {
                    "created_at"?: string,"favorite"?: boolean,"movie_id"?: number,"updated_at"?: string,"user_id"?: string,"watched"?: boolean,"watched_at"?: string | null,"watchlist"?: boolean
                  }
                  Relationships: [
                    {
      foreignKeyName: "user_movies_movie_id_fkey"
      columns: ["movie_id"]
isOneToOne: false
      referencedRelation: "movies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "user_movies_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "cinema_category_stats": {
                  Row: {
                    "avg_score": number | null,"category_key": string,"cinema_id": number,"kind": Database["public"]['Enums']["cinema_review_kind"],"votes": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "cinema_reviews_cinema_id_fkey"
      columns: ["cinema_id"]
isOneToOne: false
      referencedRelation: "cinema_rating_stats"
      referencedColumns: ["cinema_id"]
    },{
      foreignKeyName: "cinema_reviews_cinema_id_fkey"
      columns: ["cinema_id"]
isOneToOne: false
      referencedRelation: "cinemas"
      referencedColumns: ["id"]
    }
                  ]
                },"cinema_rating_stats": {
                  Row: {
                    "cinema_id": number,"establishment_avg": number | null,"establishment_count": number | null,"session_avg": number | null,"session_count": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    
                  ]
                },"cinema_screen_stats": {
                  Row: {
                    "avg_image": number | null,"avg_overall": number | null,"avg_seats": number | null,"avg_sound": number | null,"cinema_id": number,"screen_id": number,"visits": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "cinema_screens_cinema_id_fkey"
      columns: ["cinema_id"]
isOneToOne: false
      referencedRelation: "cinema_rating_stats"
      referencedColumns: ["cinema_id"]
    },{
      foreignKeyName: "cinema_screens_cinema_id_fkey"
      columns: ["cinema_id"]
isOneToOne: false
      referencedRelation: "cinemas"
      referencedColumns: ["id"]
    }
                  ]
                },"movie_category_stats": {
                  Row: {
                    "avg_score": number | null,"category_key": string,"movie_id": number,"votes": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "movie_ratings_movie_id_fkey"
      columns: ["movie_id"]
isOneToOne: false
      referencedRelation: "movies"
      referencedColumns: ["id"]
    }
                  ]
                },"movie_rating_stats": {
                  Row: {
                    "avg_overall": number | null,"cinema_answers": number | null,"cinema_yes": number | null,"last_rated_at": string | null,"length_right": number | null,"length_too_long": number | null,"length_too_short": number | null,"liked_answers": number | null,"liked_yes": number | null,"movie_id": number,"ratings_count": number | null,"recommend_answers": number | null,"recommend_yes": number | null,"rewatch_answers": number | null,"rewatch_yes": number | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "movie_ratings_movie_id_fkey"
      columns: ["movie_id"]
isOneToOne: false
      referencedRelation: "movies"
      referencedColumns: ["id"]
    }
                  ]
                },"review_feed": {
                  Row: {
                    "avatar_url": string | null,"backdrop_path": string | null,"body": string,"comment_count": number,"created_at": string,"display_name": string | null,"has_spoilers": boolean,"helpful_count": number,"id": number,"movie_id": number,"movie_is_demo": boolean,"movie_original_title": string,"movie_title": string,"not_helpful_count": number,"overall": number | null,"poster_path": string | null,"reader_score": number | null,"release_date": string | null,"status": Database["public"]['Enums']["content_status"],"title": string,"tmdb_id": number | null,"updated_at": string,"user_id": string,"username": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "reviews_movie_id_fkey"
      columns: ["movie_id"]
isOneToOne: false
      referencedRelation: "movies"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "reviews_user_id_fkey"
      columns: ["user_id"]
isOneToOne: false
      referencedRelation: "profiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Functions: {
            "admin_overview":
{ Args: Record<PropertyKey, never>; Returns: Json
                           },
"cinema_ranking":
{ Args: { "p_category"?: string,"p_city"?: string,"p_limit"?: number,"p_min_votes"?: number,"p_offset"?: number,"p_prior_weight"?: number }; Returns: {
              "cinema_id": number,"global_mean": number,"mean": number,"score": number,"total_count": number,"votes": number
            }[]
                           },
"is_active_user":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"is_staff":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"moderate_content":
{ Args: { "p_note"?: string,"p_status": Database["public"]['Enums']["content_status"],"p_target_id": string,"p_target_type": Database["public"]['Enums']["report_target"] }; Returns: undefined
                           },
"movie_activity":
{ Args: { "p_days"?: number,"p_kind"?: string,"p_limit"?: number,"p_offset"?: number }; Returns: {
              "activity": number,"movie_id": number,"ratings": number,"reviews": number,"saves": number,"total_count": number
            }[]
                           },
"movie_cinema_worthiness":
{ Args: { "p_limit"?: number,"p_min_answers"?: number,"p_offset"?: number }; Returns: {
              "answers": number,"movie_id": number,"score": number,"share": number,"total_count": number,"yes": number
            }[]
                           },
"movie_ranking":
{ Args: { "p_category"?: string,"p_limit"?: number,"p_min_votes"?: number,"p_offset"?: number,"p_prior_weight"?: number,"p_rated_since"?: string,"p_release_year"?: number,"p_worst"?: boolean }; Returns: {
              "global_mean": number,"mean": number,"movie_id": number,"score": number,"total_count": number,"votes": number
            }[]
                           },
"movie_score_distribution":
{ Args: { "p_movie_id": number }; Returns: {
              "bucket": number,"votes": number
            }[]
                           },
"normalize_text":
{ Args: { "value": string }; Returns: string
                           },
"profile_stats":
{ Args: { "p_user": string }; Returns: Json
                           },
"rating_anomalies":
{ Args: Record<PropertyKey, never>; Returns: {
              "amount": number,"detail": string,"kind": string,"movie_id": number,"user_id": string
            }[]
                           },
"recommend_for_me":
{ Args: { "p_limit"?: number }; Returns: {
              "movie_id": number,"reason": string,"score": number
            }[]
                           },
"resolve_report":
{ Args: { "p_note"?: string,"p_report_id": number,"p_status": Database["public"]['Enums']["report_status"] }; Returns: undefined
                           },
"search_cinemas":
{ Args: { "p_limit"?: number,"p_query": string }; Returns: number[]
                           },
"search_movies":
{ Args: { "p_limit"?: number,"p_query": string }; Returns: number[]
                           },
"search_people":
{ Args: { "p_limit"?: number,"p_query": string }; Returns: {
              "credits": number,"id": number,"known_for_department": string,"name": string,"profile_path": string
            }[]
                           },
"search_profiles":
{ Args: { "p_limit"?: number,"p_query": string }; Returns: string[]
                           },
"search_reviews":
{ Args: { "p_limit"?: number,"p_query": string }; Returns: number[]
                           },
"set_rating_flag":
{ Args: { "p_flagged": boolean,"p_note"?: string,"p_rating_id": number }; Returns: undefined
                           },
"set_user_role":
{ Args: { "p_role": Database["public"]['Enums']["user_role"],"p_user": string }; Returns: undefined
                           },
"set_user_suspended":
{ Args: { "p_note"?: string,"p_suspended": boolean,"p_user": string }; Returns: undefined
                           },
"similar_movies":
{ Args: { "p_limit"?: number,"p_movie_id": number }; Returns: {
              "movie_id": number,"score": number
            }[]
                           }
          }
          Enums: {
            "award_result": "nominated"|"won","cinema_review_kind": "establishment"|"session","content_status": "published"|"hidden"|"removed","credit_kind": "cast"|"crew","movie_list_kind": "now_playing"|"upcoming"|"popular","report_status": "open"|"resolved"|"dismissed","report_target": "review"|"review_comment"|"profile"|"cinema_review"|"list"|"movie"|"cinema","user_role": "user"|"moderator"|"admin"
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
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
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "graphql_public": {
          Enums: {
            
          }
        },"public": {
          Enums: {
            "award_result": ["nominated", "won"],"cinema_review_kind": ["establishment", "session"],"content_status": ["published", "hidden", "removed"],"credit_kind": ["cast", "crew"],"movie_list_kind": ["now_playing", "upcoming", "popular"],"report_status": ["open", "resolved", "dismissed"],"report_target": ["review", "review_comment", "profile", "cinema_review", "list", "movie", "cinema"],"user_role": ["user", "moderator", "admin"]
          }
        }
} as const
