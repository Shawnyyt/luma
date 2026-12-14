package com.luma.recommend.biz.service;

import com.luma.framework.common.response.PageResponse;
import com.luma.recommend.biz.model.vo.RecommendNoteReqVO;
import com.luma.recommend.biz.model.vo.RecommendNoteRspVO;

public interface RecommendService {

    /**
     * 个性化推荐信息流
     */
    PageResponse<RecommendNoteRspVO> recommend(RecommendNoteReqVO req);
}
