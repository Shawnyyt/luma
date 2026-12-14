package com.luma.search.biz.service;

import com.luma.framework.common.response.PageResponse;
import com.luma.framework.common.response.Response;
import com.luma.dto.RebuildUserDocumentReqDTO;
import com.luma.search.biz.model.vo.SearchUserReqVO;
import com.luma.search.biz.model.vo.SearchUserRspVO;

/**
 * @author: 犬小哈
 * @date: 2024/4/7 15:41
 * @version: v1.0.0
 * @description: 用户搜索业务
 **/
public interface UserService {

    /**
     * 搜索用户
     * @param searchUserReqVO
     * @return
     */
    PageResponse<SearchUserRspVO> searchUser(SearchUserReqVO searchUserReqVO);

    /**
     * 重建用户文档
     * @param rebuildUserDocumentReqDTO
     * @return
     */
    Response<Long> rebuildDocument(RebuildUserDocumentReqDTO rebuildUserDocumentReqDTO);
}
