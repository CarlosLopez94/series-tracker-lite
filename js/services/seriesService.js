import { getSupabaseClient } from '../supabase.js';

export const seriesService = {
    async getSeries() {
        const client = getSupabaseClient();
        if (!client) throw new Error('Supabase no está configurado. Por favor, introduce tus credenciales en Ajustes.');
        
        const { data, error } = await client
            .from('series')
            .select('*')
            .order('name', { ascending: true });

        if (error) throw error;
        return data || [];
    },

    async addSerie(serie) {
        const client = getSupabaseClient();
        if (!client) throw new Error('Supabase no está configurado.');

        const { data, error } = await client
            .from('series')
            .insert([{
                name: serie.name,
                season: parseInt(serie.season) || 1,
                next_chapter: parseInt(serie.next_chapter) || 1,
                url: serie.url,
                image_url: serie.image_url || ''
            }])
            .select();

        if (error) throw error;
        return data[0];
    },

    async updateSerie(serie) {
        const client = getSupabaseClient();
        if (!client) throw new Error('Supabase no está configurado.');

        const { data, error } = await client
            .from('series')
            .update({
                name: serie.name,
                season: parseInt(serie.season) || 1,
                next_chapter: parseInt(serie.next_chapter) || 1,
                url: serie.url,
                image_url: serie.image_url || ''
            })
            .eq('id', serie.id)
            .select();

        if (error) throw error;
        return data[0];
    },

    async deleteSerie(id) {
        const client = getSupabaseClient();
        if (!client) throw new Error('Supabase no está configurado.');

        const { error } = await client
            .from('series')
            .delete()
            .eq('id', id);

        if (error) throw error;
        return true;
    }
};
