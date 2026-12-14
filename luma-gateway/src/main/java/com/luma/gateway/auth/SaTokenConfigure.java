package com.luma.gateway.auth;

import cn.dev33.satoken.context.SaHolder;
import cn.dev33.satoken.exception.NotLoginException;
import cn.dev33.satoken.exception.NotPermissionException;
import cn.dev33.satoken.exception.NotRoleException;
import cn.dev33.satoken.exception.SaTokenException;
import cn.dev33.satoken.reactor.filter.SaReactorFilter;
import cn.dev33.satoken.router.SaHttpMethod;
import cn.dev33.satoken.router.SaRouter;
import cn.dev33.satoken.stp.StpUtil;
import cn.dev33.satoken.util.SaResult;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * @author: 犬小哈
 * @date: 2024/6/13 14:48
 * @version: v1.0.0
 * @description: [Sa-Token 权限认证] 配置类
 **/
@Configuration
@Slf4j
public class SaTokenConfigure {
    // 注册 Sa-Token全局过滤器
    @Bean
    public SaReactorFilter getSaReactorFilter() {
        return new SaReactorFilter()
                // 拦截地址
                .addInclude("/**")    /* 拦截全部path */
                // 鉴权方法：每次访问进入
                .setAuth(obj -> {
                    log.info("==================> SaReactorFilter, Path: {}", SaHolder.getRequest().getRequestPath());
                    // 放行跨域预检 OPTIONS 请求
                    SaRouter.match(SaHttpMethod.OPTIONS).stop();
                    // 登录校验
                    SaRouter.match("/**") // 拦截所有路由
                            .notMatch("/auth/login") // 排除登录接口
                            .notMatch("/auth/verification/code/send") // 排除验证码发送接口
                            .notMatch("/user/user/profile") // 排除用户主页查看
                            .notMatch("/note/note/detail") // 排除公开笔记详情（服务内部做可见性校验）
                            .notMatch("/note/note/published/list") // 排除用户已发布笔记列表
                            .notMatch("/comment/comment/list") // 排除一级评论列表
                            .notMatch("/comment/comment/child/list") // 排除二级评论列表
                            .notMatch("/relation/relation/following/list") // 排除关注列表
                            .notMatch("/relation/relation/fans/list") // 排除粉丝列表
                            .notMatch("/recommend/recommend/feed") // 排除推荐信息流
                            .notMatch("/search/search/note") // 排除笔记搜索
                            .notMatch("/search/search/user") // 排除用户搜索
                            .notMatch("/search/search/note/trending") // 排除热度排行（修正双前缀）
                            .notMatch("/search/search/note/suggest") // 排除搜索建议（修正双前缀）
                            .notMatch("/search/note/trending") // 兼容旧路径
                            .notMatch("/search/note/suggest") // 兼容旧路径
                            .notMatch("/agent/agent/search/summary") // 排除AI搜索总结（修正双前缀）
                            .notMatch("/agent/search/summary") // 兼容旧路径
                            .check(r -> StpUtil.checkLogin()) // 校验是否登录
                    ;

                    // 权限认证 -- 不同模块, 校验不同权限
                    // SaRouter.match("/auth/logout", r -> StpUtil.checkPermission("app:note:publish"));
                    // SaRouter.match("/auth/user/logout", r -> StpUtil.checkRole("admin"));
                    // SaRouter.match("/admin/**", r -> StpUtil.checkPermission("admin"))1;
                    // SaRouter.match("/goods/**", r -> StpUtil.checkPermission("goods"));
                    // SaRouter.match("/orders/**", r -> StpUtil.checkPermission("orders"));

                    // 更多匹配 ...  */
                })
                // 异常处理方法：每次setAuth函数出现异常时进入
                .setError(e -> {
                    // return SaResult.error(e.getMessage());
                    // 手动抛出异常，抛给全局异常处理器
                    if (e instanceof NotLoginException) {
                        throw new NotLoginException(e.getMessage(), null, null);
                    } else if (e instanceof NotPermissionException || e instanceof NotRoleException) {
                        throw new NotPermissionException(e.getMessage());
                    } else {
                        throw new RuntimeException(e.getMessage());
                    }
                })
                ;
    }
}
