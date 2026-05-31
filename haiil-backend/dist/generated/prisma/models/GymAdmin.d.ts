import type * as runtime from "@prisma/client/runtime/client";
import type * as Prisma from "../internal/prismaNamespace.js";
export type GymAdminModel = runtime.Types.Result.DefaultSelection<Prisma.$GymAdminPayload>;
export type AggregateGymAdmin = {
    _count: GymAdminCountAggregateOutputType | null;
    _min: GymAdminMinAggregateOutputType | null;
    _max: GymAdminMaxAggregateOutputType | null;
};
export type GymAdminMinAggregateOutputType = {
    id: string | null;
    gymName: string | null;
    email: string | null;
    phone: string | null;
    address: string | null;
    password: string | null;
    hasPaid: boolean | null;
    createdAt: Date | null;
    updatedAt: Date | null;
};
export type GymAdminMaxAggregateOutputType = {
    id: string | null;
    gymName: string | null;
    email: string | null;
    phone: string | null;
    address: string | null;
    password: string | null;
    hasPaid: boolean | null;
    createdAt: Date | null;
    updatedAt: Date | null;
};
export type GymAdminCountAggregateOutputType = {
    id: number;
    gymName: number;
    email: number;
    phone: number;
    address: number;
    password: number;
    hasPaid: number;
    createdAt: number;
    updatedAt: number;
    _all: number;
};
export type GymAdminMinAggregateInputType = {
    id?: true;
    gymName?: true;
    email?: true;
    phone?: true;
    address?: true;
    password?: true;
    hasPaid?: true;
    createdAt?: true;
    updatedAt?: true;
};
export type GymAdminMaxAggregateInputType = {
    id?: true;
    gymName?: true;
    email?: true;
    phone?: true;
    address?: true;
    password?: true;
    hasPaid?: true;
    createdAt?: true;
    updatedAt?: true;
};
export type GymAdminCountAggregateInputType = {
    id?: true;
    gymName?: true;
    email?: true;
    phone?: true;
    address?: true;
    password?: true;
    hasPaid?: true;
    createdAt?: true;
    updatedAt?: true;
    _all?: true;
};
export type GymAdminAggregateArgs<ExtArgs extends runtime.Types.Extensions.InternalArgs = runtime.Types.Extensions.DefaultArgs> = {
    where?: Prisma.GymAdminWhereInput;
    orderBy?: Prisma.GymAdminOrderByWithRelationInput | Prisma.GymAdminOrderByWithRelationInput[];
    cursor?: Prisma.GymAdminWhereUniqueInput;
    take?: number;
    skip?: number;
    _count?: true | GymAdminCountAggregateInputType;
    _min?: GymAdminMinAggregateInputType;
    _max?: GymAdminMaxAggregateInputType;
};
export type GetGymAdminAggregateType<T extends GymAdminAggregateArgs> = {
    [P in keyof T & keyof AggregateGymAdmin]: P extends '_count' | 'count' ? T[P] extends true ? number : Prisma.GetScalarType<T[P], AggregateGymAdmin[P]> : Prisma.GetScalarType<T[P], AggregateGymAdmin[P]>;
};
export type GymAdminGroupByArgs<ExtArgs extends runtime.Types.Extensions.InternalArgs = runtime.Types.Extensions.DefaultArgs> = {
    where?: Prisma.GymAdminWhereInput;
    orderBy?: Prisma.GymAdminOrderByWithAggregationInput | Prisma.GymAdminOrderByWithAggregationInput[];
    by: Prisma.GymAdminScalarFieldEnum[] | Prisma.GymAdminScalarFieldEnum;
    having?: Prisma.GymAdminScalarWhereWithAggregatesInput;
    take?: number;
    skip?: number;
    _count?: GymAdminCountAggregateInputType | true;
    _min?: GymAdminMinAggregateInputType;
    _max?: GymAdminMaxAggregateInputType;
};
export type GymAdminGroupByOutputType = {
    id: string;
    gymName: string;
    email: string;
    phone: string;
    address: string;
    password: string;
    hasPaid: boolean;
    createdAt: Date;
    updatedAt: Date;
    _count: GymAdminCountAggregateOutputType | null;
    _min: GymAdminMinAggregateOutputType | null;
    _max: GymAdminMaxAggregateOutputType | null;
};
export type GetGymAdminGroupByPayload<T extends GymAdminGroupByArgs> = Prisma.PrismaPromise<Array<Prisma.PickEnumerable<GymAdminGroupByOutputType, T['by']> & {
    [P in ((keyof T) & (keyof GymAdminGroupByOutputType))]: P extends '_count' ? T[P] extends boolean ? number : Prisma.GetScalarType<T[P], GymAdminGroupByOutputType[P]> : Prisma.GetScalarType<T[P], GymAdminGroupByOutputType[P]>;
}>>;
export type GymAdminWhereInput = {
    AND?: Prisma.GymAdminWhereInput | Prisma.GymAdminWhereInput[];
    OR?: Prisma.GymAdminWhereInput[];
    NOT?: Prisma.GymAdminWhereInput | Prisma.GymAdminWhereInput[];
    id?: Prisma.StringFilter<"GymAdmin"> | string;
    gymName?: Prisma.StringFilter<"GymAdmin"> | string;
    email?: Prisma.StringFilter<"GymAdmin"> | string;
    phone?: Prisma.StringFilter<"GymAdmin"> | string;
    address?: Prisma.StringFilter<"GymAdmin"> | string;
    password?: Prisma.StringFilter<"GymAdmin"> | string;
    hasPaid?: Prisma.BoolFilter<"GymAdmin"> | boolean;
    createdAt?: Prisma.DateTimeFilter<"GymAdmin"> | Date | string;
    updatedAt?: Prisma.DateTimeFilter<"GymAdmin"> | Date | string;
};
export type GymAdminOrderByWithRelationInput = {
    id?: Prisma.SortOrder;
    gymName?: Prisma.SortOrder;
    email?: Prisma.SortOrder;
    phone?: Prisma.SortOrder;
    address?: Prisma.SortOrder;
    password?: Prisma.SortOrder;
    hasPaid?: Prisma.SortOrder;
    createdAt?: Prisma.SortOrder;
    updatedAt?: Prisma.SortOrder;
};
export type GymAdminWhereUniqueInput = Prisma.AtLeast<{
    id?: string;
    email?: string;
    AND?: Prisma.GymAdminWhereInput | Prisma.GymAdminWhereInput[];
    OR?: Prisma.GymAdminWhereInput[];
    NOT?: Prisma.GymAdminWhereInput | Prisma.GymAdminWhereInput[];
    gymName?: Prisma.StringFilter<"GymAdmin"> | string;
    phone?: Prisma.StringFilter<"GymAdmin"> | string;
    address?: Prisma.StringFilter<"GymAdmin"> | string;
    password?: Prisma.StringFilter<"GymAdmin"> | string;
    hasPaid?: Prisma.BoolFilter<"GymAdmin"> | boolean;
    createdAt?: Prisma.DateTimeFilter<"GymAdmin"> | Date | string;
    updatedAt?: Prisma.DateTimeFilter<"GymAdmin"> | Date | string;
}, "id" | "email">;
export type GymAdminOrderByWithAggregationInput = {
    id?: Prisma.SortOrder;
    gymName?: Prisma.SortOrder;
    email?: Prisma.SortOrder;
    phone?: Prisma.SortOrder;
    address?: Prisma.SortOrder;
    password?: Prisma.SortOrder;
    hasPaid?: Prisma.SortOrder;
    createdAt?: Prisma.SortOrder;
    updatedAt?: Prisma.SortOrder;
    _count?: Prisma.GymAdminCountOrderByAggregateInput;
    _max?: Prisma.GymAdminMaxOrderByAggregateInput;
    _min?: Prisma.GymAdminMinOrderByAggregateInput;
};
export type GymAdminScalarWhereWithAggregatesInput = {
    AND?: Prisma.GymAdminScalarWhereWithAggregatesInput | Prisma.GymAdminScalarWhereWithAggregatesInput[];
    OR?: Prisma.GymAdminScalarWhereWithAggregatesInput[];
    NOT?: Prisma.GymAdminScalarWhereWithAggregatesInput | Prisma.GymAdminScalarWhereWithAggregatesInput[];
    id?: Prisma.StringWithAggregatesFilter<"GymAdmin"> | string;
    gymName?: Prisma.StringWithAggregatesFilter<"GymAdmin"> | string;
    email?: Prisma.StringWithAggregatesFilter<"GymAdmin"> | string;
    phone?: Prisma.StringWithAggregatesFilter<"GymAdmin"> | string;
    address?: Prisma.StringWithAggregatesFilter<"GymAdmin"> | string;
    password?: Prisma.StringWithAggregatesFilter<"GymAdmin"> | string;
    hasPaid?: Prisma.BoolWithAggregatesFilter<"GymAdmin"> | boolean;
    createdAt?: Prisma.DateTimeWithAggregatesFilter<"GymAdmin"> | Date | string;
    updatedAt?: Prisma.DateTimeWithAggregatesFilter<"GymAdmin"> | Date | string;
};
export type GymAdminCreateInput = {
    id?: string;
    gymName: string;
    email: string;
    phone: string;
    address: string;
    password: string;
    hasPaid?: boolean;
    createdAt?: Date | string;
    updatedAt?: Date | string;
};
export type GymAdminUncheckedCreateInput = {
    id?: string;
    gymName: string;
    email: string;
    phone: string;
    address: string;
    password: string;
    hasPaid?: boolean;
    createdAt?: Date | string;
    updatedAt?: Date | string;
};
export type GymAdminUpdateInput = {
    id?: Prisma.StringFieldUpdateOperationsInput | string;
    gymName?: Prisma.StringFieldUpdateOperationsInput | string;
    email?: Prisma.StringFieldUpdateOperationsInput | string;
    phone?: Prisma.StringFieldUpdateOperationsInput | string;
    address?: Prisma.StringFieldUpdateOperationsInput | string;
    password?: Prisma.StringFieldUpdateOperationsInput | string;
    hasPaid?: Prisma.BoolFieldUpdateOperationsInput | boolean;
    createdAt?: Prisma.DateTimeFieldUpdateOperationsInput | Date | string;
    updatedAt?: Prisma.DateTimeFieldUpdateOperationsInput | Date | string;
};
export type GymAdminUncheckedUpdateInput = {
    id?: Prisma.StringFieldUpdateOperationsInput | string;
    gymName?: Prisma.StringFieldUpdateOperationsInput | string;
    email?: Prisma.StringFieldUpdateOperationsInput | string;
    phone?: Prisma.StringFieldUpdateOperationsInput | string;
    address?: Prisma.StringFieldUpdateOperationsInput | string;
    password?: Prisma.StringFieldUpdateOperationsInput | string;
    hasPaid?: Prisma.BoolFieldUpdateOperationsInput | boolean;
    createdAt?: Prisma.DateTimeFieldUpdateOperationsInput | Date | string;
    updatedAt?: Prisma.DateTimeFieldUpdateOperationsInput | Date | string;
};
export type GymAdminCreateManyInput = {
    id?: string;
    gymName: string;
    email: string;
    phone: string;
    address: string;
    password: string;
    hasPaid?: boolean;
    createdAt?: Date | string;
    updatedAt?: Date | string;
};
export type GymAdminUpdateManyMutationInput = {
    id?: Prisma.StringFieldUpdateOperationsInput | string;
    gymName?: Prisma.StringFieldUpdateOperationsInput | string;
    email?: Prisma.StringFieldUpdateOperationsInput | string;
    phone?: Prisma.StringFieldUpdateOperationsInput | string;
    address?: Prisma.StringFieldUpdateOperationsInput | string;
    password?: Prisma.StringFieldUpdateOperationsInput | string;
    hasPaid?: Prisma.BoolFieldUpdateOperationsInput | boolean;
    createdAt?: Prisma.DateTimeFieldUpdateOperationsInput | Date | string;
    updatedAt?: Prisma.DateTimeFieldUpdateOperationsInput | Date | string;
};
export type GymAdminUncheckedUpdateManyInput = {
    id?: Prisma.StringFieldUpdateOperationsInput | string;
    gymName?: Prisma.StringFieldUpdateOperationsInput | string;
    email?: Prisma.StringFieldUpdateOperationsInput | string;
    phone?: Prisma.StringFieldUpdateOperationsInput | string;
    address?: Prisma.StringFieldUpdateOperationsInput | string;
    password?: Prisma.StringFieldUpdateOperationsInput | string;
    hasPaid?: Prisma.BoolFieldUpdateOperationsInput | boolean;
    createdAt?: Prisma.DateTimeFieldUpdateOperationsInput | Date | string;
    updatedAt?: Prisma.DateTimeFieldUpdateOperationsInput | Date | string;
};
export type GymAdminCountOrderByAggregateInput = {
    id?: Prisma.SortOrder;
    gymName?: Prisma.SortOrder;
    email?: Prisma.SortOrder;
    phone?: Prisma.SortOrder;
    address?: Prisma.SortOrder;
    password?: Prisma.SortOrder;
    hasPaid?: Prisma.SortOrder;
    createdAt?: Prisma.SortOrder;
    updatedAt?: Prisma.SortOrder;
};
export type GymAdminMaxOrderByAggregateInput = {
    id?: Prisma.SortOrder;
    gymName?: Prisma.SortOrder;
    email?: Prisma.SortOrder;
    phone?: Prisma.SortOrder;
    address?: Prisma.SortOrder;
    password?: Prisma.SortOrder;
    hasPaid?: Prisma.SortOrder;
    createdAt?: Prisma.SortOrder;
    updatedAt?: Prisma.SortOrder;
};
export type GymAdminMinOrderByAggregateInput = {
    id?: Prisma.SortOrder;
    gymName?: Prisma.SortOrder;
    email?: Prisma.SortOrder;
    phone?: Prisma.SortOrder;
    address?: Prisma.SortOrder;
    password?: Prisma.SortOrder;
    hasPaid?: Prisma.SortOrder;
    createdAt?: Prisma.SortOrder;
    updatedAt?: Prisma.SortOrder;
};
export type StringFieldUpdateOperationsInput = {
    set?: string;
};
export type BoolFieldUpdateOperationsInput = {
    set?: boolean;
};
export type DateTimeFieldUpdateOperationsInput = {
    set?: Date | string;
};
export type GymAdminSelect<ExtArgs extends runtime.Types.Extensions.InternalArgs = runtime.Types.Extensions.DefaultArgs> = runtime.Types.Extensions.GetSelect<{
    id?: boolean;
    gymName?: boolean;
    email?: boolean;
    phone?: boolean;
    address?: boolean;
    password?: boolean;
    hasPaid?: boolean;
    createdAt?: boolean;
    updatedAt?: boolean;
}, ExtArgs["result"]["gymAdmin"]>;
export type GymAdminSelectCreateManyAndReturn<ExtArgs extends runtime.Types.Extensions.InternalArgs = runtime.Types.Extensions.DefaultArgs> = runtime.Types.Extensions.GetSelect<{
    id?: boolean;
    gymName?: boolean;
    email?: boolean;
    phone?: boolean;
    address?: boolean;
    password?: boolean;
    hasPaid?: boolean;
    createdAt?: boolean;
    updatedAt?: boolean;
}, ExtArgs["result"]["gymAdmin"]>;
export type GymAdminSelectUpdateManyAndReturn<ExtArgs extends runtime.Types.Extensions.InternalArgs = runtime.Types.Extensions.DefaultArgs> = runtime.Types.Extensions.GetSelect<{
    id?: boolean;
    gymName?: boolean;
    email?: boolean;
    phone?: boolean;
    address?: boolean;
    password?: boolean;
    hasPaid?: boolean;
    createdAt?: boolean;
    updatedAt?: boolean;
}, ExtArgs["result"]["gymAdmin"]>;
export type GymAdminSelectScalar = {
    id?: boolean;
    gymName?: boolean;
    email?: boolean;
    phone?: boolean;
    address?: boolean;
    password?: boolean;
    hasPaid?: boolean;
    createdAt?: boolean;
    updatedAt?: boolean;
};
export type GymAdminOmit<ExtArgs extends runtime.Types.Extensions.InternalArgs = runtime.Types.Extensions.DefaultArgs> = runtime.Types.Extensions.GetOmit<"id" | "gymName" | "email" | "phone" | "address" | "password" | "hasPaid" | "createdAt" | "updatedAt", ExtArgs["result"]["gymAdmin"]>;
export type $GymAdminPayload<ExtArgs extends runtime.Types.Extensions.InternalArgs = runtime.Types.Extensions.DefaultArgs> = {
    name: "GymAdmin";
    objects: {};
    scalars: runtime.Types.Extensions.GetPayloadResult<{
        id: string;
        gymName: string;
        email: string;
        phone: string;
        address: string;
        password: string;
        hasPaid: boolean;
        createdAt: Date;
        updatedAt: Date;
    }, ExtArgs["result"]["gymAdmin"]>;
    composites: {};
};
export type GymAdminGetPayload<S extends boolean | null | undefined | GymAdminDefaultArgs> = runtime.Types.Result.GetResult<Prisma.$GymAdminPayload, S>;
export type GymAdminCountArgs<ExtArgs extends runtime.Types.Extensions.InternalArgs = runtime.Types.Extensions.DefaultArgs> = Omit<GymAdminFindManyArgs, 'select' | 'include' | 'distinct' | 'omit'> & {
    select?: GymAdminCountAggregateInputType | true;
};
export interface GymAdminDelegate<ExtArgs extends runtime.Types.Extensions.InternalArgs = runtime.Types.Extensions.DefaultArgs, GlobalOmitOptions = {}> {
    [K: symbol]: {
        types: Prisma.TypeMap<ExtArgs>['model']['GymAdmin'];
        meta: {
            name: 'GymAdmin';
        };
    };
    findUnique<T extends GymAdminFindUniqueArgs>(args: Prisma.SelectSubset<T, GymAdminFindUniqueArgs<ExtArgs>>): Prisma.Prisma__GymAdminClient<runtime.Types.Result.GetResult<Prisma.$GymAdminPayload<ExtArgs>, T, "findUnique", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>;
    findUniqueOrThrow<T extends GymAdminFindUniqueOrThrowArgs>(args: Prisma.SelectSubset<T, GymAdminFindUniqueOrThrowArgs<ExtArgs>>): Prisma.Prisma__GymAdminClient<runtime.Types.Result.GetResult<Prisma.$GymAdminPayload<ExtArgs>, T, "findUniqueOrThrow", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>;
    findFirst<T extends GymAdminFindFirstArgs>(args?: Prisma.SelectSubset<T, GymAdminFindFirstArgs<ExtArgs>>): Prisma.Prisma__GymAdminClient<runtime.Types.Result.GetResult<Prisma.$GymAdminPayload<ExtArgs>, T, "findFirst", GlobalOmitOptions> | null, null, ExtArgs, GlobalOmitOptions>;
    findFirstOrThrow<T extends GymAdminFindFirstOrThrowArgs>(args?: Prisma.SelectSubset<T, GymAdminFindFirstOrThrowArgs<ExtArgs>>): Prisma.Prisma__GymAdminClient<runtime.Types.Result.GetResult<Prisma.$GymAdminPayload<ExtArgs>, T, "findFirstOrThrow", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>;
    findMany<T extends GymAdminFindManyArgs>(args?: Prisma.SelectSubset<T, GymAdminFindManyArgs<ExtArgs>>): Prisma.PrismaPromise<runtime.Types.Result.GetResult<Prisma.$GymAdminPayload<ExtArgs>, T, "findMany", GlobalOmitOptions>>;
    create<T extends GymAdminCreateArgs>(args: Prisma.SelectSubset<T, GymAdminCreateArgs<ExtArgs>>): Prisma.Prisma__GymAdminClient<runtime.Types.Result.GetResult<Prisma.$GymAdminPayload<ExtArgs>, T, "create", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>;
    createMany<T extends GymAdminCreateManyArgs>(args?: Prisma.SelectSubset<T, GymAdminCreateManyArgs<ExtArgs>>): Prisma.PrismaPromise<Prisma.BatchPayload>;
    createManyAndReturn<T extends GymAdminCreateManyAndReturnArgs>(args?: Prisma.SelectSubset<T, GymAdminCreateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<runtime.Types.Result.GetResult<Prisma.$GymAdminPayload<ExtArgs>, T, "createManyAndReturn", GlobalOmitOptions>>;
    delete<T extends GymAdminDeleteArgs>(args: Prisma.SelectSubset<T, GymAdminDeleteArgs<ExtArgs>>): Prisma.Prisma__GymAdminClient<runtime.Types.Result.GetResult<Prisma.$GymAdminPayload<ExtArgs>, T, "delete", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>;
    update<T extends GymAdminUpdateArgs>(args: Prisma.SelectSubset<T, GymAdminUpdateArgs<ExtArgs>>): Prisma.Prisma__GymAdminClient<runtime.Types.Result.GetResult<Prisma.$GymAdminPayload<ExtArgs>, T, "update", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>;
    deleteMany<T extends GymAdminDeleteManyArgs>(args?: Prisma.SelectSubset<T, GymAdminDeleteManyArgs<ExtArgs>>): Prisma.PrismaPromise<Prisma.BatchPayload>;
    updateMany<T extends GymAdminUpdateManyArgs>(args: Prisma.SelectSubset<T, GymAdminUpdateManyArgs<ExtArgs>>): Prisma.PrismaPromise<Prisma.BatchPayload>;
    updateManyAndReturn<T extends GymAdminUpdateManyAndReturnArgs>(args: Prisma.SelectSubset<T, GymAdminUpdateManyAndReturnArgs<ExtArgs>>): Prisma.PrismaPromise<runtime.Types.Result.GetResult<Prisma.$GymAdminPayload<ExtArgs>, T, "updateManyAndReturn", GlobalOmitOptions>>;
    upsert<T extends GymAdminUpsertArgs>(args: Prisma.SelectSubset<T, GymAdminUpsertArgs<ExtArgs>>): Prisma.Prisma__GymAdminClient<runtime.Types.Result.GetResult<Prisma.$GymAdminPayload<ExtArgs>, T, "upsert", GlobalOmitOptions>, never, ExtArgs, GlobalOmitOptions>;
    count<T extends GymAdminCountArgs>(args?: Prisma.Subset<T, GymAdminCountArgs>): Prisma.PrismaPromise<T extends runtime.Types.Utils.Record<'select', any> ? T['select'] extends true ? number : Prisma.GetScalarType<T['select'], GymAdminCountAggregateOutputType> : number>;
    aggregate<T extends GymAdminAggregateArgs>(args: Prisma.Subset<T, GymAdminAggregateArgs>): Prisma.PrismaPromise<GetGymAdminAggregateType<T>>;
    groupBy<T extends GymAdminGroupByArgs, HasSelectOrTake extends Prisma.Or<Prisma.Extends<'skip', Prisma.Keys<T>>, Prisma.Extends<'take', Prisma.Keys<T>>>, OrderByArg extends Prisma.True extends HasSelectOrTake ? {
        orderBy: GymAdminGroupByArgs['orderBy'];
    } : {
        orderBy?: GymAdminGroupByArgs['orderBy'];
    }, OrderFields extends Prisma.ExcludeUnderscoreKeys<Prisma.Keys<Prisma.MaybeTupleToUnion<T['orderBy']>>>, ByFields extends Prisma.MaybeTupleToUnion<T['by']>, ByValid extends Prisma.Has<ByFields, OrderFields>, HavingFields extends Prisma.GetHavingFields<T['having']>, HavingValid extends Prisma.Has<ByFields, HavingFields>, ByEmpty extends T['by'] extends never[] ? Prisma.True : Prisma.False, InputErrors extends ByEmpty extends Prisma.True ? `Error: "by" must not be empty.` : HavingValid extends Prisma.False ? {
        [P in HavingFields]: P extends ByFields ? never : P extends string ? `Error: Field "${P}" used in "having" needs to be provided in "by".` : [
            Error,
            'Field ',
            P,
            ` in "having" needs to be provided in "by"`
        ];
    }[HavingFields] : 'take' extends Prisma.Keys<T> ? 'orderBy' extends Prisma.Keys<T> ? ByValid extends Prisma.True ? {} : {
        [P in OrderFields]: P extends ByFields ? never : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`;
    }[OrderFields] : 'Error: If you provide "take", you also need to provide "orderBy"' : 'skip' extends Prisma.Keys<T> ? 'orderBy' extends Prisma.Keys<T> ? ByValid extends Prisma.True ? {} : {
        [P in OrderFields]: P extends ByFields ? never : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`;
    }[OrderFields] : 'Error: If you provide "skip", you also need to provide "orderBy"' : ByValid extends Prisma.True ? {} : {
        [P in OrderFields]: P extends ByFields ? never : `Error: Field "${P}" in "orderBy" needs to be provided in "by"`;
    }[OrderFields]>(args: Prisma.SubsetIntersection<T, GymAdminGroupByArgs, OrderByArg> & InputErrors): {} extends InputErrors ? GetGymAdminGroupByPayload<T> : Prisma.PrismaPromise<InputErrors>;
    readonly fields: GymAdminFieldRefs;
}
export interface Prisma__GymAdminClient<T, Null = never, ExtArgs extends runtime.Types.Extensions.InternalArgs = runtime.Types.Extensions.DefaultArgs, GlobalOmitOptions = {}> extends Prisma.PrismaPromise<T> {
    readonly [Symbol.toStringTag]: "PrismaPromise";
    then<TResult1 = T, TResult2 = never>(onfulfilled?: ((value: T) => TResult1 | PromiseLike<TResult1>) | undefined | null, onrejected?: ((reason: any) => TResult2 | PromiseLike<TResult2>) | undefined | null): runtime.Types.Utils.JsPromise<TResult1 | TResult2>;
    catch<TResult = never>(onrejected?: ((reason: any) => TResult | PromiseLike<TResult>) | undefined | null): runtime.Types.Utils.JsPromise<T | TResult>;
    finally(onfinally?: (() => void) | undefined | null): runtime.Types.Utils.JsPromise<T>;
}
export interface GymAdminFieldRefs {
    readonly id: Prisma.FieldRef<"GymAdmin", 'String'>;
    readonly gymName: Prisma.FieldRef<"GymAdmin", 'String'>;
    readonly email: Prisma.FieldRef<"GymAdmin", 'String'>;
    readonly phone: Prisma.FieldRef<"GymAdmin", 'String'>;
    readonly address: Prisma.FieldRef<"GymAdmin", 'String'>;
    readonly password: Prisma.FieldRef<"GymAdmin", 'String'>;
    readonly hasPaid: Prisma.FieldRef<"GymAdmin", 'Boolean'>;
    readonly createdAt: Prisma.FieldRef<"GymAdmin", 'DateTime'>;
    readonly updatedAt: Prisma.FieldRef<"GymAdmin", 'DateTime'>;
}
export type GymAdminFindUniqueArgs<ExtArgs extends runtime.Types.Extensions.InternalArgs = runtime.Types.Extensions.DefaultArgs> = {
    select?: Prisma.GymAdminSelect<ExtArgs> | null;
    omit?: Prisma.GymAdminOmit<ExtArgs> | null;
    where: Prisma.GymAdminWhereUniqueInput;
};
export type GymAdminFindUniqueOrThrowArgs<ExtArgs extends runtime.Types.Extensions.InternalArgs = runtime.Types.Extensions.DefaultArgs> = {
    select?: Prisma.GymAdminSelect<ExtArgs> | null;
    omit?: Prisma.GymAdminOmit<ExtArgs> | null;
    where: Prisma.GymAdminWhereUniqueInput;
};
export type GymAdminFindFirstArgs<ExtArgs extends runtime.Types.Extensions.InternalArgs = runtime.Types.Extensions.DefaultArgs> = {
    select?: Prisma.GymAdminSelect<ExtArgs> | null;
    omit?: Prisma.GymAdminOmit<ExtArgs> | null;
    where?: Prisma.GymAdminWhereInput;
    orderBy?: Prisma.GymAdminOrderByWithRelationInput | Prisma.GymAdminOrderByWithRelationInput[];
    cursor?: Prisma.GymAdminWhereUniqueInput;
    take?: number;
    skip?: number;
    distinct?: Prisma.GymAdminScalarFieldEnum | Prisma.GymAdminScalarFieldEnum[];
};
export type GymAdminFindFirstOrThrowArgs<ExtArgs extends runtime.Types.Extensions.InternalArgs = runtime.Types.Extensions.DefaultArgs> = {
    select?: Prisma.GymAdminSelect<ExtArgs> | null;
    omit?: Prisma.GymAdminOmit<ExtArgs> | null;
    where?: Prisma.GymAdminWhereInput;
    orderBy?: Prisma.GymAdminOrderByWithRelationInput | Prisma.GymAdminOrderByWithRelationInput[];
    cursor?: Prisma.GymAdminWhereUniqueInput;
    take?: number;
    skip?: number;
    distinct?: Prisma.GymAdminScalarFieldEnum | Prisma.GymAdminScalarFieldEnum[];
};
export type GymAdminFindManyArgs<ExtArgs extends runtime.Types.Extensions.InternalArgs = runtime.Types.Extensions.DefaultArgs> = {
    select?: Prisma.GymAdminSelect<ExtArgs> | null;
    omit?: Prisma.GymAdminOmit<ExtArgs> | null;
    where?: Prisma.GymAdminWhereInput;
    orderBy?: Prisma.GymAdminOrderByWithRelationInput | Prisma.GymAdminOrderByWithRelationInput[];
    cursor?: Prisma.GymAdminWhereUniqueInput;
    take?: number;
    skip?: number;
    distinct?: Prisma.GymAdminScalarFieldEnum | Prisma.GymAdminScalarFieldEnum[];
};
export type GymAdminCreateArgs<ExtArgs extends runtime.Types.Extensions.InternalArgs = runtime.Types.Extensions.DefaultArgs> = {
    select?: Prisma.GymAdminSelect<ExtArgs> | null;
    omit?: Prisma.GymAdminOmit<ExtArgs> | null;
    data: Prisma.XOR<Prisma.GymAdminCreateInput, Prisma.GymAdminUncheckedCreateInput>;
};
export type GymAdminCreateManyArgs<ExtArgs extends runtime.Types.Extensions.InternalArgs = runtime.Types.Extensions.DefaultArgs> = {
    data: Prisma.GymAdminCreateManyInput | Prisma.GymAdminCreateManyInput[];
    skipDuplicates?: boolean;
};
export type GymAdminCreateManyAndReturnArgs<ExtArgs extends runtime.Types.Extensions.InternalArgs = runtime.Types.Extensions.DefaultArgs> = {
    select?: Prisma.GymAdminSelectCreateManyAndReturn<ExtArgs> | null;
    omit?: Prisma.GymAdminOmit<ExtArgs> | null;
    data: Prisma.GymAdminCreateManyInput | Prisma.GymAdminCreateManyInput[];
    skipDuplicates?: boolean;
};
export type GymAdminUpdateArgs<ExtArgs extends runtime.Types.Extensions.InternalArgs = runtime.Types.Extensions.DefaultArgs> = {
    select?: Prisma.GymAdminSelect<ExtArgs> | null;
    omit?: Prisma.GymAdminOmit<ExtArgs> | null;
    data: Prisma.XOR<Prisma.GymAdminUpdateInput, Prisma.GymAdminUncheckedUpdateInput>;
    where: Prisma.GymAdminWhereUniqueInput;
};
export type GymAdminUpdateManyArgs<ExtArgs extends runtime.Types.Extensions.InternalArgs = runtime.Types.Extensions.DefaultArgs> = {
    data: Prisma.XOR<Prisma.GymAdminUpdateManyMutationInput, Prisma.GymAdminUncheckedUpdateManyInput>;
    where?: Prisma.GymAdminWhereInput;
    limit?: number;
};
export type GymAdminUpdateManyAndReturnArgs<ExtArgs extends runtime.Types.Extensions.InternalArgs = runtime.Types.Extensions.DefaultArgs> = {
    select?: Prisma.GymAdminSelectUpdateManyAndReturn<ExtArgs> | null;
    omit?: Prisma.GymAdminOmit<ExtArgs> | null;
    data: Prisma.XOR<Prisma.GymAdminUpdateManyMutationInput, Prisma.GymAdminUncheckedUpdateManyInput>;
    where?: Prisma.GymAdminWhereInput;
    limit?: number;
};
export type GymAdminUpsertArgs<ExtArgs extends runtime.Types.Extensions.InternalArgs = runtime.Types.Extensions.DefaultArgs> = {
    select?: Prisma.GymAdminSelect<ExtArgs> | null;
    omit?: Prisma.GymAdminOmit<ExtArgs> | null;
    where: Prisma.GymAdminWhereUniqueInput;
    create: Prisma.XOR<Prisma.GymAdminCreateInput, Prisma.GymAdminUncheckedCreateInput>;
    update: Prisma.XOR<Prisma.GymAdminUpdateInput, Prisma.GymAdminUncheckedUpdateInput>;
};
export type GymAdminDeleteArgs<ExtArgs extends runtime.Types.Extensions.InternalArgs = runtime.Types.Extensions.DefaultArgs> = {
    select?: Prisma.GymAdminSelect<ExtArgs> | null;
    omit?: Prisma.GymAdminOmit<ExtArgs> | null;
    where: Prisma.GymAdminWhereUniqueInput;
};
export type GymAdminDeleteManyArgs<ExtArgs extends runtime.Types.Extensions.InternalArgs = runtime.Types.Extensions.DefaultArgs> = {
    where?: Prisma.GymAdminWhereInput;
    limit?: number;
};
export type GymAdminDefaultArgs<ExtArgs extends runtime.Types.Extensions.InternalArgs = runtime.Types.Extensions.DefaultArgs> = {
    select?: Prisma.GymAdminSelect<ExtArgs> | null;
    omit?: Prisma.GymAdminOmit<ExtArgs> | null;
};
