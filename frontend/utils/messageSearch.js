import api from './api';

class MessageSearch {
  async searchMessages(userId, query, conversationId = null, limit = 20, offset = 0) {
    try {
      if (!query || query.trim().length === 0) {
        return {
          success: false,
          error: 'Search query cannot be empty'
        };
      }

      const params = {
        userId,
        query: query.trim(),
        limit,
        offset
      };

      if (conversationId) {
        params.conversationId = conversationId;
      }

      console.log('[MessageSearch] Searching with params:', params);

      const response = await api.get('/search-messages', { params });

      if (response.data) {
        return {
          success: true,
          messages: response.data.messages || [],
          totalCount: response.data.totalCount || 0,
          offset: response.data.offset || 0,
          limit: response.data.limit || limit,
          hasMore: response.data.hasMore || false
        };
      }

      return { success: false, error: 'Invalid response format' };
    } catch (error) {
      console.error('[MessageSearch] Search error:', error);
      return {
        success: false,
        error: error.response?.data?.error || error.message || 'Search failed'
      };
    }
  }

  async loadMore(userId, query, conversationId = null, currentOffset, limit = 20) {
    try {
      return await this.searchMessages(
        userId,
        query,
        conversationId,
        limit,
        currentOffset + limit
      );
    } catch (error) {
      console.error('[MessageSearch] Load more error:', error);
      return { success: false, error: error.message };
    }
  }

  highlightQuery(text, query) {
    if (!query || !text) return text;

    const regex = new RegExp(`(${query})`, 'gi');
    const parts = text.split(regex);

    return parts.map((part, index) => ({
      text: part,
      isMatch: regex.test(part)
    }));
  }

  formatSearchResult(message, query) {
    let preview = message.message;
    
    if (preview.length > 100) {
      const queryIndex = preview.toLowerCase().indexOf(query.toLowerCase());
      if (queryIndex > -1) {
        const start = Math.max(0, queryIndex - 20);
        const end = Math.min(preview.length, queryIndex + query.length + 80);
        preview = `...${preview.substring(start, end)}...`;
      } else {
        preview = preview.substring(0, 100) + '...';
      }
    }

    return {
      ...message,
      preview,
      timestamp: new Date(message.timestamp).toLocaleString()
    };
  }
}

const messageSearch = new MessageSearch();
export default messageSearch;
