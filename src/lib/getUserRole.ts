import { supabase } from './supabase'

export async function getUserProfile() {

  const {
    data: { user }
  } = await supabase.auth.getUser()

  if (!user) return null

  const { data } =
    await supabase
      .from('profiles')
      .select('role,factory')
      .eq('id', user.id)
      .single()

  return data || null
}

export async function getUserRole() {
  const profile = await getUserProfile()
  return profile?.role || null
}
