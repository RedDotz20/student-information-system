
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
            "attendance": {
                  Row: {
                    "created_at": string,"days_present": number,"enrollment_id": string,"id": string,"month": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"days_present": number,"enrollment_id": string,"id"?: string,"month": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"days_present"?: number,"enrollment_id"?: string,"id"?: string,"month"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "attendance_enrollment_id_fkey"
      columns: ["enrollment_id"]
isOneToOne: false
      referencedRelation: "enrollments"
      referencedColumns: ["id"]
    }
                  ]
                },"audit_log": {
                  Row: {
                    "action": string,"actor": string | null,"at": string,"id": number,"new_data": Json | null,"old_data": Json | null,"row_id": string | null,"table_name": string
                  }
                  ComputedFields: never
                  Insert: {
                    "action": string,"actor"?: string | null,"at"?: string,"id"?: never,"new_data"?: Json | null,"old_data"?: Json | null,"row_id"?: string | null,"table_name": string
                  }
                  Update: {
                    "action"?: string,"actor"?: string | null,"at"?: string,"id"?: never,"new_data"?: Json | null,"old_data"?: Json | null,"row_id"?: string | null,"table_name"?: string
                  }
                  Relationships: [
                    
                  ]
                },"core_value_ratings": {
                  Row: {
                    "created_at": string,"enrollment_id": string,"id": string,"quarter": number,"rating": string,"statement": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"enrollment_id": string,"id"?: string,"quarter": number,"rating": string,"statement": number,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"enrollment_id"?: string,"id"?: string,"quarter"?: number,"rating"?: string,"statement"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "core_value_ratings_enrollment_id_fkey"
      columns: ["enrollment_id"]
isOneToOne: false
      referencedRelation: "enrollments"
      referencedColumns: ["id"]
    }
                  ]
                },"courses": {
                  Row: {
                    "code": string,"created_at": string,"description": string | null,"id": string,"title": string,"units": number,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "code": string,"created_at"?: string,"description"?: string | null,"id"?: string,"title": string,"units": number,"updated_at"?: string
                  }
                  Update: {
                    "code"?: string,"created_at"?: string,"description"?: string | null,"id"?: string,"title"?: string,"units"?: number,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"enrollments": {
                  Row: {
                    "cancelled_on": string | null,"created_at": string,"enrolled_on": string,"grade": number,"id": string,"lis_remarks": string | null,"lis_status": string | null,"registration_number": string | null,"remarks": string | null,"school_year_id": string,"section_id": string | null,"sned_section_id": string | null,"status": string,"strand": string | null,"student_id": string,"student_type": string,"subsidy": string | null,"subsidy_application_submitted": boolean,"subsidy_encoded": boolean,"subsidy_origin": string | null,"subsidy_status": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cancelled_on"?: string | null,"created_at"?: string,"enrolled_on"?: string,"grade": number,"id"?: string,"lis_remarks"?: string | null,"lis_status"?: string | null,"registration_number"?: string | null,"remarks"?: string | null,"school_year_id": string,"section_id"?: string | null,"sned_section_id"?: string | null,"status"?: string,"strand"?: string | null,"student_id": string,"student_type"?: string,"subsidy"?: string | null,"subsidy_application_submitted"?: boolean,"subsidy_encoded"?: boolean,"subsidy_origin"?: string | null,"subsidy_status"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "cancelled_on"?: string | null,"created_at"?: string,"enrolled_on"?: string,"grade"?: number,"id"?: string,"lis_remarks"?: string | null,"lis_status"?: string | null,"registration_number"?: string | null,"remarks"?: string | null,"school_year_id"?: string,"section_id"?: string | null,"sned_section_id"?: string | null,"status"?: string,"strand"?: string | null,"student_id"?: string,"student_type"?: string,"subsidy"?: string | null,"subsidy_application_submitted"?: boolean,"subsidy_encoded"?: boolean,"subsidy_origin"?: string | null,"subsidy_status"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "enrollments_school_year_id_fkey"
      columns: ["school_year_id"]
isOneToOne: false
      referencedRelation: "school_years"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "enrollments_section_id_fkey"
      columns: ["section_id"]
isOneToOne: false
      referencedRelation: "sections"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "enrollments_sned_section_id_fkey"
      columns: ["sned_section_id"]
isOneToOne: false
      referencedRelation: "sections"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "enrollments_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"grades": {
                  Row: {
                    "created_at": string,"enrollment_id": string,"grade": number,"id": string,"quarter": number,"subject_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"enrollment_id": string,"grade": number,"id"?: string,"quarter": number,"subject_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"enrollment_id"?: string,"grade"?: number,"id"?: string,"quarter"?: number,"subject_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "grades_enrollment_id_fkey"
      columns: ["enrollment_id"]
isOneToOne: false
      referencedRelation: "enrollments"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "grades_subject_id_fkey"
      columns: ["subject_id"]
isOneToOne: false
      referencedRelation: "subjects"
      referencedColumns: ["id"]
    }
                  ]
                },"legacy_course_enrollments": {
                  Row: {
                    "course_id": string,"created_at": string,"grade": number | null,"id": string,"status": string,"student_id": string,"term": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "course_id": string,"created_at"?: string,"grade"?: number | null,"id"?: string,"status"?: string,"student_id": string,"term": string,"updated_at"?: string
                  }
                  Update: {
                    "course_id"?: string,"created_at"?: string,"grade"?: number | null,"id"?: string,"status"?: string,"student_id"?: string,"term"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "legacy_course_enrollments_course_id_fkey"
      columns: ["course_id"]
isOneToOne: false
      referencedRelation: "courses"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "legacy_course_enrollments_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"school_days": {
                  Row: {
                    "created_at": string,"days": number,"id": string,"month": string,"school_year_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"days": number,"id"?: string,"month": string,"school_year_id": string,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"days"?: number,"id"?: string,"month"?: string,"school_year_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "school_days_school_year_id_fkey"
      columns: ["school_year_id"]
isOneToOne: false
      referencedRelation: "school_years"
      referencedColumns: ["id"]
    }
                  ]
                },"school_profile": {
                  Row: {
                    "address": string | null,"emails": string | null,"id": boolean,"name": string,"phones": string | null,"prepared_by": string | null,"principal_name": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"emails"?: string | null,"id"?: boolean,"name"?: string,"phones"?: string | null,"prepared_by"?: string | null,"principal_name"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "address"?: string | null,"emails"?: string | null,"id"?: boolean,"name"?: string,"phones"?: string | null,"prepared_by"?: string | null,"principal_name"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"school_years": {
                  Row: {
                    "created_at": string,"end_date": string | null,"id": string,"is_current": boolean,"name": string,"start_date": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"end_date"?: string | null,"id"?: string,"is_current"?: boolean,"name": string,"start_date"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"end_date"?: string | null,"id"?: string,"is_current"?: boolean,"name"?: string,"start_date"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"sections": {
                  Row: {
                    "adviser_id": string | null,"adviser_name": string | null,"created_at": string,"grade": number | null,"id": string,"name": string,"program": string,"room": string | null,"schedule": string | null,"school_year_id": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "adviser_id"?: string | null,"adviser_name"?: string | null,"created_at"?: string,"grade"?: number | null,"id"?: string,"name": string,"program"?: string,"room"?: string | null,"schedule"?: string | null,"school_year_id": string,"updated_at"?: string
                  }
                  Update: {
                    "adviser_id"?: string | null,"adviser_name"?: string | null,"created_at"?: string,"grade"?: number | null,"id"?: string,"name"?: string,"program"?: string,"room"?: string | null,"schedule"?: string | null,"school_year_id"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "sections_adviser_id_fkey"
      columns: ["adviser_id"]
isOneToOne: false
      referencedRelation: "staff_members"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "sections_school_year_id_fkey"
      columns: ["school_year_id"]
isOneToOne: false
      referencedRelation: "school_years"
      referencedColumns: ["id"]
    }
                  ]
                },"staff": {
                  Row: {
                    "created_at": string,"user_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"user_id": string
                  }
                  Update: {
                    "created_at"?: string,"user_id"?: string
                  }
                  Relationships: [
                    
                  ]
                },"staff_members": {
                  Row: {
                    "address": string | null,"average_working_days": string | null,"category": string,"created_at": string,"date_hired": string | null,"date_of_birth": string | null,"degree": string | null,"designation": string | null,"email": string | null,"employment_status": string,"first_name": string,"id": string,"is_licensed": boolean,"last_name": string,"middle_name": string | null,"mobile": string | null,"prc_license_no": string | null,"remarks": string | null,"teaching_load": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"average_working_days"?: string | null,"category"?: string,"created_at"?: string,"date_hired"?: string | null,"date_of_birth"?: string | null,"degree"?: string | null,"designation"?: string | null,"email"?: string | null,"employment_status"?: string,"first_name": string,"id"?: string,"is_licensed"?: boolean,"last_name": string,"middle_name"?: string | null,"mobile"?: string | null,"prc_license_no"?: string | null,"remarks"?: string | null,"teaching_load"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "address"?: string | null,"average_working_days"?: string | null,"category"?: string,"created_at"?: string,"date_hired"?: string | null,"date_of_birth"?: string | null,"degree"?: string | null,"designation"?: string | null,"email"?: string | null,"employment_status"?: string,"first_name"?: string,"id"?: string,"is_licensed"?: boolean,"last_name"?: string,"middle_name"?: string | null,"mobile"?: string | null,"prc_license_no"?: string | null,"remarks"?: string | null,"teaching_load"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"student_documents": {
                  Row: {
                    "copy": string | null,"created_at": string,"for_grade": number | null,"id": string,"imported": boolean,"notes": string | null,"received_on": string | null,"status": string,"storage_path": string | null,"student_id": string,"type": string,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "copy"?: string | null,"created_at"?: string,"for_grade"?: number | null,"id"?: string,"imported"?: boolean,"notes"?: string | null,"received_on"?: string | null,"status"?: string,"storage_path"?: string | null,"student_id": string,"type": string,"updated_at"?: string
                  }
                  Update: {
                    "copy"?: string | null,"created_at"?: string,"for_grade"?: number | null,"id"?: string,"imported"?: boolean,"notes"?: string | null,"received_on"?: string | null,"status"?: string,"storage_path"?: string | null,"student_id"?: string,"type"?: string,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "student_documents_student_id_fkey"
      columns: ["student_id"]
isOneToOne: false
      referencedRelation: "students"
      referencedColumns: ["id"]
    }
                  ]
                },"students": {
                  Row: {
                    "address": string | null,"contact_number": string | null,"created_at": string,"date_of_birth": string,"father_name": string | null,"father_occupation": string | null,"first_name": string,"grade": number | null,"id": string,"is_new": boolean,"last_name": string,"lrn": string | null,"middle_name": string | null,"mother_name": string | null,"mother_occupation": string | null,"previous_school": string | null,"registration_number": string | null,"remarks": string | null,"section": string | null,"sex": string | null,"submitted_documents": (string)[],"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "address"?: string | null,"contact_number"?: string | null,"created_at"?: string,"date_of_birth": string,"father_name"?: string | null,"father_occupation"?: string | null,"first_name": string,"grade"?: number | null,"id"?: string,"is_new"?: boolean,"last_name": string,"lrn"?: string | null,"middle_name"?: string | null,"mother_name"?: string | null,"mother_occupation"?: string | null,"previous_school"?: string | null,"registration_number"?: string | null,"remarks"?: string | null,"section"?: string | null,"sex"?: string | null,"submitted_documents"?: (string)[],"updated_at"?: string
                  }
                  Update: {
                    "address"?: string | null,"contact_number"?: string | null,"created_at"?: string,"date_of_birth"?: string,"father_name"?: string | null,"father_occupation"?: string | null,"first_name"?: string,"grade"?: number | null,"id"?: string,"is_new"?: boolean,"last_name"?: string,"lrn"?: string | null,"middle_name"?: string | null,"mother_name"?: string | null,"mother_occupation"?: string | null,"previous_school"?: string | null,"registration_number"?: string | null,"remarks"?: string | null,"section"?: string | null,"sex"?: string | null,"submitted_documents"?: (string)[],"updated_at"?: string
                  }
                  Relationships: [
                    
                  ]
                },"subjects": {
                  Row: {
                    "created_at": string,"grade": number,"id": string,"name": string,"parent_id": string | null,"school_year_id": string,"semester": number | null,"sort_order": number,"strand": string | null,"updated_at": string
                  }
                  ComputedFields: never
                  Insert: {
                    "created_at"?: string,"grade": number,"id"?: string,"name": string,"parent_id"?: string | null,"school_year_id": string,"semester"?: number | null,"sort_order"?: number,"strand"?: string | null,"updated_at"?: string
                  }
                  Update: {
                    "created_at"?: string,"grade"?: number,"id"?: string,"name"?: string,"parent_id"?: string | null,"school_year_id"?: string,"semester"?: number | null,"sort_order"?: number,"strand"?: string | null,"updated_at"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "subjects_parent_id_fkey"
      columns: ["parent_id"]
isOneToOne: false
      referencedRelation: "subjects"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "subjects_school_year_id_fkey"
      columns: ["school_year_id"]
isOneToOne: false
      referencedRelation: "school_years"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            [_ in never]: never
          }
          Functions: {
            "copy_subjects":
{ Args: { "p_from_grade": number,"p_from_year": string,"p_to_grade": number,"p_to_year": string }; Returns: number
                           },
"import_school_year":
{ Args: { "p_payload": Json,"p_school_year_id": string }; Returns: Json
                           },
"import_staff_members":
{ Args: { "p_staff": Json }; Returns: number
                           },
"is_staff":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"rollover_school_year":
{ Args: { "p_from": string,"p_to": string }; Returns: Json
                           },
"set_current_school_year":
{ Args: { "p_id": string }; Returns: undefined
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
            
          }
        }
} as const
